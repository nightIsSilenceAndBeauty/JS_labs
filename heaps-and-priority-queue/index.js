function compareNumbers(first, second) {
  return first - second;
}

function siftDown(items, index, size, compare) {
  while (true) {
    const left = index * 2 + 1;
    const right = left + 1;
    let best = index;

    if (left < size && compare(items[left], items[best]) > 0) {
      best = left;
    }

    if (right < size && compare(items[right], items[best]) > 0) {
      best = right;
    }

    if (best === index) {
      return;
    }

    [items[index], items[best]] = [items[best], items[index]];
    index = best;
  }
}

// Просмотр вершины O(1), вставка и извлечение O(log n), память O(n)
// Положительный результат compare означает, что первый элемент ближе к вершине
class Heap {
  #items = [];
  #compare;

  constructor(compare = compareNumbers) {
    this.#compare = compare;
  }

  get size() {
    return this.#items.length;
  }

  peek() {
    return this.#items[0];
  }

  push(value) {
    this.#items.push(value);
    let index = this.size - 1;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);

      if (this.#compare(this.#items[index], this.#items[parent]) <= 0) {
        break;
      }

      [this.#items[index], this.#items[parent]] = [this.#items[parent], this.#items[index]];
      index = parent;
    }
  }

  pop() {
    if (this.size === 0) {
      return undefined;
    }

    const first = this.peek();
    const last = this.#items.pop();

    if (this.size > 0) {
      this.#items[0] = last;
      siftDown(this.#items, 0, this.size, this.#compare);
    }

    return first;
  }
}

// Построение кучи O(n), сортировка O(n log n), дополнительная память O(1)
function heapSort(items, compare = compareNumbers) {
  for (let index = Math.floor(items.length / 2) - 1; index >= 0; index--) {
    siftDown(items, index, items.length, compare);
  }

  for (let end = items.length - 1; end > 0; end--) {
    [items[0], items[end]] = [items[end], items[0]];
    siftDown(items, 0, end, compare);
  }

  return items;
}

// Время O(n log(k + 1)), дополнительная память O(k)
function topK(items, k, compare) {
  if (!Number.isInteger(k) || k < 0) {
    throw new RangeError("k должно быть целым неотрицательным числом");
  }

  if (k === 0) {
    return [];
  }

  const heap = new Heap((first, second) => compare(second, first));

  for (const item of items) {
    if (heap.size < k) {
      heap.push(item);
    } else if (compare(item, heap.peek()) > 0) {
      heap.pop();
      heap.push(item);
    }
  }

  const result = new Array(heap.size);

  for (let index = result.length - 1; index >= 0; index--) {
    result[index] = heap.pop();
  }

  return result;
}

function topKLargest(items, k, compare = compareNumbers) {
  return topK(items, k, compare);
}

function topKSmallest(items, k, compare = compareNumbers) {
  return topK(items, k, (first, second) => compare(second, first));
}

// Добавление и извлечение O(log n), просмотр первой задачи O(1), память O(n)
class PriorityQueue {
  #heap;

  constructor(comparePriority = compareNumbers) {
    this.#heap = new Heap((first, second) => comparePriority(first.priority, second.priority));
  }

  enqueue(value, priority) {
    this.#heap.push({ value, priority });
  }

  peek() {
    return this.#heap.peek()?.value;
  }

  dequeue() {
    return this.#heap.pop()?.value;
  }
}

const numbers = [7, 2, 9, 1, 5, 8];
const maxHeap = new Heap();
const minHeap = new Heap((first, second) => compareNumbers(second, first));

for (const number of numbers) {
  maxHeap.push(number);
  minHeap.push(number);
}

console.log("Вершина Max Heap", maxHeap.peek());
console.log("Вершина Min Heap", minHeap.peek());
console.log("После сортировки", heapSort([...numbers]));
console.log("Три наибольших", topKLargest(numbers, 3));
console.log("Три наименьших", topKSmallest(numbers, 3));

const tasks = new PriorityQueue();
tasks.enqueue("Проверить лабу", 1);
tasks.enqueue("Написать лабу", 2);
console.log("Первая задача", tasks.dequeue());
