import * as ReactDOM from 'react-dom';

// Present up to React 18
const findDOMNode: ((instance: any) => any) | undefined = (ReactDOM as any).findDOMNode;

function firstHostNode(fiber: any): any {
  while (fiber && !(fiber.stateNode && fiber.stateNode.nodeType)) {
    fiber = fiber.child;
  }
  return fiber ? fiber.stateNode : null;
}

// The DOM node a class component renders. React 19 has no public API for this,
// so there it reads React's internal tree.
export function findNode(instance: any): Element | null {
  if (findDOMNode) return findDOMNode(instance);

  const fiber = instance._reactInternals;
  if (!fiber) return null;

  // An instance can point at either copy of its fiber; only the current one
  // leads to a node that is still in the page
  for (const candidate of [fiber, fiber.alternate]) {
    const node = firstHostNode(candidate);
    if (node && node.parentNode) return node;
  }
  return null;
}
