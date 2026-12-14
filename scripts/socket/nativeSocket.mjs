
import { format, localize } from "../utils/i18n.mjs";

var NativeSocket = class {
  functions = new Map();
  pending = new Map();
  constructor(id) {
    this.channel = `module.${id}`;
    game.socket.on(this.channel, (message, senderId) => {
      this.receive(message, senderId).catch((error) => {
        console.error("Advanced Token Movement | Socket failure", error);
        ui.notifications.error(`Advanced Token Movement: ${error.message}`);
      });
    });
    Hooks.on("canvasTearDown", () => {
      for (const { reject, timer } of this.pending.values()) {
        clearTimeout(timer);
        reject(new Error(localize("Errors.SceneChangedDuringSocketRequest")));
      }
      this.pending.clear();
    });
  }
  register(name, handler) {
    if (this.functions.has(name))
      throw new Error(format("Errors.DuplicateSocketHandler", { name }));
    this.functions.set(name, handler);
  }
  async executeForEveryone(name, ...args) {
    this.send({ type: "command", name, args });
    return this.execute(name, args, game.userId);
  }
  async executeForOthers(name, ...args) {
    this.send({ type: "command", name, args });
  }
  async executeAsGM(name, ...args) {
    if (game.user.isGM) return this.execute(name, args, game.userId);
    const gm = game.users.activeGM;
    if (!gm) throw new Error(localize("Errors.ActiveGMRequired"));
    const id = foundry.utils.randomID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(format("Errors.SocketRequestTimedOut", { name })));
      }, 1e4);
      this.pending.set(id, { resolve, reject, timer, recipient: gm.id });
      this.send({ type: "request", id, name, args, recipient: gm.id });
    });
  }
  send(message) {
    game.socket.emit(this.channel, { ...message, sceneId: canvas.scene?.id });
  }
  async execute(name, args, senderId) {
    const handler = this.functions.get(name);
    if (!handler)
      throw new Error(format("Errors.UnregisteredSocketHandler", { name }));
    const user = game.users.get(senderId);
    if (!user) throw new Error(localize("Errors.UnknownSocketSender"));
    if (name === "resolveWildcardMatches") {
      const pattern = args[0];
      if (typeof pattern !== "string" || pattern.length > 2048 || pattern.includes("..") || !/(?:\.(ogg|mp3|wav|flac|webm|m4a)|\*)$/i.test(pattern)) {
        throw new Error(localize("Errors.InvalidWildcardSoundPath"));
      }
    } else if (name === "panToFitPositions") {
      if (!user.isGM) throw new Error(localize("Errors.OnlyGMMayBroadcastCameraFraming"));
    } else {
      const token = canvas.tokens?.get(args[0]);
      if (!token || !token.document.testUserPermission(user, "OWNER")) {
        throw new Error(localize("Errors.SocketSenderDoesNotOwnToken"));
      }
      if (name === "handleSetDraggerUserId" && args[1] !== null && args[1] !== senderId) {
        throw new Error(localize("Errors.InvalidDragOwner"));
      }
      if (name === "handleDragEnd" && senderId !== game.userId) args[3] = false;
    }
    return handler(...args);
  }
  async receive(message, senderId) {
    if (!message || message.sceneId !== canvas.scene?.id) return;
    if (message.type === "result" || message.type === "error") {
      const pending = this.pending.get(message.id);
      if (!pending || pending.recipient !== senderId) return;
      clearTimeout(pending.timer);
      this.pending.delete(message.id);
      if (message.type === "error") pending.reject(new Error(message.error));
      else pending.resolve(message.result);
      return;
    }
    if (!Array.isArray(message.args) || message.args.length > 10) {
      throw new Error(localize("Errors.InvalidSocketArguments"));
    }
    if (message.type === "command") {
      if (message.name === "resolveWildcardMatches")
        throw new Error(localize("Errors.WildcardSoundsRequireGM"));
      await this.execute(message.name, message.args, senderId);
    } else if (message.type === "request" && message.recipient === game.userId) {
      if (!game.user.isGM || message.name !== "resolveWildcardMatches") {
        throw new Error(localize("Errors.InvalidGMSocketRequest"));
      }
      try {
        const result = await this.execute(message.name, message.args, senderId);
        this.send({ type: "result", id: message.id, result });
      } catch (error) {
        this.send({ type: "error", id: message.id, error: error.message });
        throw error;
      }
    }
  }
};
export {
  NativeSocket
};
