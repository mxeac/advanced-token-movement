export function ScrollableSettingsMixin(Base) {
  return class extends Base {
    #scrollObserver;

    async _onRender(context, options) {
      await super._onRender(context, options);
      this.#scrollObserver?.disconnect();
      const section = this.element.querySelector('[data-application-part="config"]');
      const updateScrollbar = () => {
        section.classList.remove("has-scrollbar");
        section.classList.toggle("has-scrollbar", section.scrollHeight > section.clientHeight);
      };
      this.#scrollObserver = new ResizeObserver(updateScrollbar);
      this.#scrollObserver.observe(section);
      for (const child of section.children) this.#scrollObserver.observe(child);
      updateScrollbar();
    }

    _onClose(options) {
      this.#scrollObserver?.disconnect();
      super._onClose(options);
    }
  };
}
