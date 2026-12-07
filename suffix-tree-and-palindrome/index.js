class SuffixNode {
  constructor(start, end, parent = null) {
    this.start = start;
    this.end = end;
    this.parent = parent;
    this.depth = (parent?.depth ?? 0) + end - start;
    this.children = new Map();
  }
}

// Ребро хранит границы участка строки, поэтому дерево занимает O(n) памяти
// Вставка всех суффиксов занимает O(n * n) времени в худшем случае
class SuffixTree {
  #root = new SuffixNode(0, 0);
  #symbols;
  #leaves = [];

  constructor(text) {
    this.#symbols = [...text, Symbol()];

    for (let start = 0; start < this.#symbols.length; start++) {
      this.#leaves.push(this.#insertSuffix(start));
    }
  }

  #insertSuffix(start) {
    let node = this.#root;
    let position = start;

    while (true) {
      const child = node.children.get(this.#symbols[position]);

      if (!child) {
        break;
      }

      let matched = 0;

      while (
        child.start + matched < child.end &&
        this.#symbols[child.start + matched] === this.#symbols[position + matched]
      ) {
        matched++;
      }

      position += matched;

      if (child.start + matched === child.end) {
        node = child;
        continue;
      }

      // Делим ребро там, где суффиксы начинают отличаться
      const split = new SuffixNode(child.start, child.start + matched, node);
      node.children.set(this.#symbols[child.start], split);
      child.start += matched;
      child.parent = split;
      split.children.set(this.#symbols[child.start], child);
      node = split;
      break;
    }

    const leaf = new SuffixNode(position, this.#symbols.length, node);
    node.children.set(this.#symbols[position], leaf);
    return leaf;
  }

  // Глубина общего предка показывает длину общего начала двух суффиксов
  commonPrefixLength(firstStart, secondStart) {
    let first = this.#leaves[firstStart];
    let second = this.#leaves[secondStart];

    while (first !== second) {
      if (first.depth > second.depth) {
        first = first.parent;
      } else {
        second = second.parent;
      }
    }

    return Math.min(first.depth, this.#symbols.length - 1 - Math.max(firstStart, secondStart));
  }
}

// Проверка всех центров занимает до O(n*n) времени и O(n) памяти
function longestPalindrome(text) {
  const letters = [...text];
  const reversed = [...letters].reverse();
  const tree = new SuffixTree([...letters, Symbol(), ...reversed]);
  const reversedStart = letters.length + 1;
  let bestStart = 0;
  let bestLength = 0;

  for (let center = 0; center < letters.length; center++) {
    const mirror = reversedStart + letters.length - 1 - center;

    // Центр в букве, её учитываем только один раз
    const oddRadius = tree.commonPrefixLength(center, mirror);
    const oddLength = 2 * oddRadius - 1;

    if (oddLength > bestLength) {
      bestStart = center - oddRadius + 1;
      bestLength = oddLength;
    }

    // Центр между буквами, слева начинаем с предыдущей буквы
    if (center > 0) {
      const evenRadius = tree.commonPrefixLength(center, mirror + 1);
      const evenLength = 2 * evenRadius;

      if (evenLength > bestLength) {
        bestStart = center - evenRadius;
        bestLength = evenLength;
      }
    }
  }

  return letters.slice(bestStart, bestStart + bestLength).join("");
}

console.log("банан", longestPalindrome("банан"));
console.log("анна", longestPalindrome("анна"));
