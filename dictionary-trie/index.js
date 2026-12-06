const NODE_SIZE = 3;
const FIRST_CHILD = 1;
const NEXT_SIBLING = 2;
const WORD_END = 1 << 21;
const CHARACTER_MASK = WORD_END - 1;

// Общие начала слов хранятся один раз
// Если разных непустых начал P, вместе с корнем получается P + 1 узлов
// Один узел занимает 12 байт, с запасом буфер занимает до 24 * (P + 1) байт
// В худшем случае память O(N), где N суммарная длина слов
// Меньше гарантировать нельзя, даже одно слово длины N может требовать N бит
class Trie {
  #nodes = new Uint32Array(2 * NODE_SIZE);
  #nextNode = NODE_SIZE;

  // Добавление занимает O(L * A), где L означает длину слова, A означает число букв в алфавите
  // Если буфер растёт, копирование всех узлов занимает O(P) за все расширения вместе
  add(word) {
    let node = 0;

    for (const letter of word) {
      const code = letter.codePointAt(0);
      const child = this.#findChild(node, code);
      node = child || this.#addChild(node, code);
    }

    this.#nodes[node] |= WORD_END;
  }

  // W слов общей длины S добавляются в пустой словарь за O(W+S*A)
  addWords(words) {
    for (const word of words) {
      this.add(word);
    }
  }

  // Поиск занимает O(L*A), в алфавите из 33 букв до 33 сравнений на букву
  has(word) {
    let node = 0;

    for (const letter of word) {
      node = this.#findChild(node, letter.codePointAt(0));

      if (node === 0) {
        return false;
      }
    }

    return (this.#nodes[node] & WORD_END) !== 0;
  }

  #findChild(node, code) {
    let child = this.#nodes[node + FIRST_CHILD];

    while (child !== 0) {
      if ((this.#nodes[child] & CHARACTER_MASK) === code) {
        return child;
      }

      child = this.#nodes[child + NEXT_SIBLING];
    }

    return 0;
  }

  #addChild(node, code) {
    const child = this.#nextNode;

    if (child === this.#nodes.length) {
      const expanded = new Uint32Array(this.#nodes.length * 2);
      expanded.set(this.#nodes);
      this.#nodes = expanded;
    }

    this.#nodes[child] = code;
    this.#nodes[child + NEXT_SIBLING] = this.#nodes[node + FIRST_CHILD];
    this.#nodes[node + FIRST_CHILD] = child;
    this.#nextNode += NODE_SIZE;

    return child;
  }
}

const dictionary = new Trie();
dictionary.addWords(["кот", "котик", "кошка"]);
dictionary.add("дом");

console.log("кот", dictionary.has("кот"));
console.log("ко", dictionary.has("ко"));
console.log("дом", dictionary.has("дом"));
