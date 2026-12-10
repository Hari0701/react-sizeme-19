// A port of react-sizeme (c) 2016 Sean Matheson, MIT.
import * as React from 'react';

import { findNode } from './dom';
import resizeDetector = require('./resize-detector');
import { debounce, throttle } from './timing';

const errMsg = 'react-sizeme: an error occurred whilst stopping to listen to node size changes';

const defaultConfig = {
  monitorWidth: true,
  monitorHeight: false,
  refreshRate: 16,
  refreshMode: 'throttle',
  noPlaceholder: false,
  resizeDetectorStrategy: 'scroll',
};

const getDisplayName = (component: any) => component.displayName || component.name || 'Component';

function invariant(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

// A class, so there is an instance to find the DOM node from
class ReferenceWrapper extends React.Component<{ children?: React.ReactNode }> {
  static displayName = 'SizeMeReferenceWrapper';

  render() {
    return React.Children.only(this.props.children) as React.ReactElement;
  }
}

function Placeholder({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const props: any = {};
  if (!className && !style) {
    props.style = { width: '100%', height: '100%' };
  } else {
    if (className) props.className = className;
    if (style) props.style = style;
  }
  return React.createElement('div', props);
}
Placeholder.displayName = 'SizeMePlaceholder';

function renderWrapper(WrappedComponent: any) {
  function SizeMeRenderer(props: any) {
    const { explicitRef, className, style, size, disablePlaceholder, onSize, ...restProps } = props;
    const noSizeData = size == null || (size.width == null && size.height == null);

    const renderProps: any = { className, style };
    if (size != null) renderProps.size = size;

    const toRender =
      noSizeData && !disablePlaceholder
        ? React.createElement(Placeholder, { className, style })
        : React.createElement(WrappedComponent, { ...renderProps, ...restProps });

    return React.createElement(ReferenceWrapper, { ref: explicitRef }, toRender);
  }

  SizeMeRenderer.displayName = `SizeMeRenderer(${getDisplayName(WrappedComponent)})`;
  return SizeMeRenderer;
}

function withSize(config: any = defaultConfig) {
  const {
    monitorWidth = defaultConfig.monitorWidth,
    monitorHeight = defaultConfig.monitorHeight,
    refreshRate = defaultConfig.refreshRate,
    refreshMode = defaultConfig.refreshMode,
    noPlaceholder = defaultConfig.noPlaceholder,
    resizeDetectorStrategy = defaultConfig.resizeDetectorStrategy,
  } = config;

  invariant(
    monitorWidth || monitorHeight,
    'You have to monitor at least one of the width or height when using "sizeMe"'
  );
  invariant(
    refreshRate >= 16,
    "It is highly recommended that you don't put your refreshRate lower than 16 as this may cause layout thrashing."
  );
  invariant(
    refreshMode === 'throttle' || refreshMode === 'debounce',
    'The refreshMode should have a value of "throttle" or "debounce"'
  );

  const delay = refreshMode === 'throttle' ? throttle : debounce;

  return function WrapComponent(WrappedComponent: any) {
    const SizeMeRenderWrapper = renderWrapper(WrappedComponent);

    class SizeAwareComponent extends React.Component<any, any> {
      static displayName = `SizeMe(${getDisplayName(WrappedComponent)})`;
      static WrappedComponent = WrappedComponent;

      domEl: Element | null = null;
      element: any = null;
      detector!: ReturnType<typeof resizeDetector>;
      strategy?: 'callback' | 'render';
      callbackState: any;
      active = false;
      state = { width: undefined, height: undefined };

      componentDidMount() {
        // Set here, not in the constructor, so Strict Mode's remount works
        this.active = true;
        this.detector = this.detector || resizeDetector(resizeDetectorStrategy);
        this.determineStrategy(this.props);
        this.handleDOMNode();
      }

      componentDidUpdate() {
        this.determineStrategy(this.props);
        this.handleDOMNode();
      }

      componentWillUnmount() {
        // Ignore events that are still on their way
        this.active = false;
        this.uninstall();
      }

      uninstall = () => {
        if (this.domEl) {
          try {
            this.detector.uninstall(this.domEl);
          } catch (err) {
            console.warn(errMsg);
          }
          this.domEl = null;
        }
      };

      determineStrategy = (props: any) => {
        if (props.onSize) {
          if (!this.callbackState) this.callbackState = { ...this.state };
          this.strategy = 'callback';
        } else {
          this.strategy = 'render';
        }
      };

      handleDOMNode() {
        const found = this.element && findNode(this.element);

        if (!found) {
          this.uninstall();
          return;
        }
        if (this.domEl !== found) {
          this.uninstall();
          this.domEl = found;
          this.detector.listenTo(found, this.checkIfSizeChanged);
        }
      }

      refCallback = (element: any) => {
        this.element = element;
      };

      checkIfSizeChanged = delay(refreshRate, (element: Element) => {
        if (!this.active) return;

        const { width, height } = element.getBoundingClientRect();
        const next: any = {
          width: monitorWidth ? width : null,
          height: monitorHeight ? height : null,
        };
        const current: any = this.strategy === 'callback' ? this.callbackState : this.state;

        if ((monitorWidth && current.width !== next.width) || (monitorHeight && current.height !== next.height)) {
          if (this.strategy === 'callback') {
            this.callbackState = next;
            this.props.onSize(next);
          }
          this.setState(next);
        }
      });

      render() {
        const disablePlaceholder =
          withSize.enableSSRBehaviour || withSize.noPlaceholders || noPlaceholder || this.strategy === 'callback';

        return React.createElement(SizeMeRenderWrapper, {
          explicitRef: this.refCallback,
          size: this.strategy === 'callback' ? null : { ...this.state },
          disablePlaceholder,
          ...this.props,
        });
      }
    }

    return SizeAwareComponent as React.ComponentType<any>;
  };
}

/** Deprecated: use `noPlaceholders`. */
withSize.enableSSRBehaviour = false;
/** Turns placeholders off for every component. */
withSize.noPlaceholders = false;

export = withSize;
