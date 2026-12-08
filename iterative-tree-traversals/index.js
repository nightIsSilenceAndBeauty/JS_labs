// getChildren возвращает массив потомков в порядке обхода
function bfs(root, getChildren) {
  if (root == null) {
    return [];
  }

  const queue = [root];

  for (let index = 0; index < queue.length; index++) {
    for (const child of getChildren(queue[index])) {
      if (child != null) {
        queue.push(child);
      }
    }
  }

  return queue;
}

function dfs(root, getChildren, visitAfter) {
  if (root == null) {
    return [];
  }

  const result = [];
  const stack = [{ node: root, children: getChildren(root), nextChild: 0 }];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];

    if (current.nextChild === visitAfter(current.children.length)) {
      result.push(current.node);
    }

    if (current.nextChild === current.children.length) {
      stack.pop();
      continue;
    }

    const child = current.children[current.nextChild];
    current.nextChild++;

    if (child != null) {
      stack.push({ node: child, children: getChildren(child), nextChild: 0 });
    }
  }

  return result;
}

// Сначала первый потомок, потом сам узел, затем остальные потомки
function dfsInorder(root, getChildren) {
  return dfs(root, getChildren, (count) => Math.min(1, count));
}

function dfsPreorder(root, getChildren) {
  return dfs(root, getChildren, () => 0);
}

function dfsPostorder(root, getChildren) {
  return dfs(root, getChildren, (count) => count);
}

const tree = {
  value: "A",
  children: [
    { value: "B", children: [{ value: "E" }, { value: "F" }] },
    { value: "C" },
    { value: "D" }
  ]
};

const getChildren = (node) => node.children ?? [];
const names = (nodes) => nodes.map((node) => node.value).join(" ");

console.log("BFS", names(bfs(tree, getChildren)));
console.log("DFS Inorder", names(dfsInorder(tree, getChildren)));
console.log("DFS Preorder", names(dfsPreorder(tree, getChildren)));
console.log("DFS Postorder", names(dfsPostorder(tree, getChildren)));
