// Время O(n) для отсортированного массива и O(n * n) в худшем случае
// Дополнительная память O(1)
function insertionSort(numbers) {
  for (let index = 1; index < numbers.length; index++) {
    const number = numbers[index];
    let position = index;

    while (position > 0 && numbers[position - 1] > number) {
      numbers[position] = numbers[position - 1];
      position--;
    }

    numbers[position] = number;
  }

  return numbers;
}

// Время O(log n), дополнительная память O(1)
function binarySearch(numbers, target) {
  let left = 0;
  let right = numbers.length - 1;

  while (left <= right) {
    const middle = left + Math.floor((right - left) / 2);

    if (numbers[middle] === target) {
      return middle;
    }

    if (numbers[middle] < target) {
      left = middle + 1;
    } else {
      right = middle - 1;
    }
  }

  return -1;
}

// Время O(n), дополнительная память O(n) в худшем случае
function areBracketsBalanced(text) {
  const closingBrackets = {
    "(": ")",
    "[": "]",
    "{": "}",
    "<": ">"
  };
  const expected = [];

  for (const bracket of text) {
    const closing = closingBrackets[bracket];

    if (closing) {
      expected.push(closing);
    } else if (expected.pop() !== bracket) {
      return false;
    }
  }

  return expected.length === 0;
}

const numbers = insertionSort([5, 2, 8, 1, 4]);
console.log("После сортировки", numbers);
console.log("Индекс числа 4", binarySearch(numbers, 4));
console.log("Индекс числа 7", binarySearch(numbers, 7));
console.log("({})", areBracketsBalanced("({})"));
console.log("({)}", areBracketsBalanced("({)}"));
