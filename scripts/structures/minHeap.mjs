
import { localize } from "../utils/i18n.mjs";

var MinHeap = class {
  heap;
  cmp;
  constructor(cmp) {
    this.cmp = cmp;
    this.heap = [];
  }
  peek() {
    if (this.isEmpty()) return void 0;
    return this.cmp ? this.heap[0] : this.heap[0].item;
  }
  push(item, priority) {
    if (this.cmp) {
      if (priority !== void 0) {
        throw new Error(
          localize("Errors.CannotSpecifyPriorityWithComparator")
        );
      }
      this.heap.push(item);
    } else {
      if (priority === void 0) {
        throw new Error(
          localize("Errors.PriorityRequiredWithoutComparator")
        );
      }
      this.heap.push({ item, priority });
    }
    this.bubbleUp(this.heap.length - 1);
  }
  pop() {
    if (this.heap.length === 0) return void 0;
    const top = this.cmp ? this.heap[0] : this.heap[0].item;
    const end = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = end;
      this.bubbleDown(0);
    }
    return top;
  }
  isEmpty() {
    return this.heap.length === 0;
  }
  compare(i, j) {
    if (this.cmp) {
      const h = this.heap;
      return this.cmp(h[i], h[j]);
    } else {
      const h = this.heap;
      return h[i].priority - h[j].priority;
    }
  }
  bubbleUp(idx) {
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (this.compare(idx, parentIdx) >= 0) break;
      [this.heap[idx], this.heap[parentIdx]] = [
        this.heap[parentIdx],
        this.heap[idx]
      ];
      idx = parentIdx;
    }
  }
  bubbleDown(idx) {
    const length = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < length && this.compare(left, smallest) < 0) {
        smallest = left;
      }
      if (right < length && this.compare(right, smallest) < 0) {
        smallest = right;
      }
      if (smallest === idx) break;
      [this.heap[idx], this.heap[smallest]] = [
        this.heap[smallest],
        this.heap[idx]
      ];
      idx = smallest;
    }
  }
};
export {
  MinHeap
};
