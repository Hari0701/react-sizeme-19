# react-sizeme-19

A drop-in replacement for [react-sizeme](https://github.com/ctrlplusb/react-sizeme) that works with React 19 (and 16.8 to 18). It makes a component aware of its own width and height.

On React 19, react-sizeme crashes with `findDOMNode is not a function`. This doesn't.

```bash
npm install react-sizeme-19
```

```jsx
import sizeMe, { SizeMe } from 'react-sizeme-19';

function Box({ size }) {
  return <div>{size.width}px wide</div>;
}

export default sizeMe({ monitorHeight: true })(Box);

// or as a render prop
<SizeMe>{({ size }) => <div>{size.width}px wide</div>}</SizeMe>;
```

## Moving from react-sizeme

Change the import. `sizeMe`, `withSize`, `SizeMe`, `onSize`, `noPlaceholders` and the options are the same.

## What is different

- Sizes come from `ResizeObserver` instead of `element-resize-detector`. `resizeDetectorStrategy` is accepted and ignored.
- Without `ResizeObserver` (very old browsers) no size is reported.
- Changing the options on `<SizeMe>` applies at once.
- No dependencies.

## Options

| Option | Default |
|---|---|
| `monitorWidth` | `true` |
| `monitorHeight` | `false` |
| `refreshRate` | `16` (ms, minimum 16) |
| `refreshMode` | `'throttle'` or `'debounce'` |
| `noPlaceholder` | `false` |

## One limitation

React 19 has no public way to find the element a class component renders, so there this package reads React's internal tree, as the drop-in API leaves no other option. A future React release could change it. For new code, `ResizeObserver` with a ref is enough.

## License

MIT. Based on react-sizeme by Sean Matheson.
