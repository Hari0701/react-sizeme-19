import * as React from 'react';
import withSize = require('./with-size');

const shallowEqual = (a: any, b: any) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((key) => Object.is(a[key], b[key]));

class SizeMe extends React.Component<any, any> {
  SizeAware!: React.ComponentType<any>;
  state = { size: { width: undefined, height: undefined } };

  constructor(props: any) {
    super(props);
    const { children, render, ...config } = props;
    this.createComponent(config);
  }

  componentDidUpdate(prevProps: any) {
    const { children, render, ...config } = this.props;
    const { children: prevChildren, render: prevRender, ...prevConfig } = prevProps;
    if (!shallowEqual(config, prevConfig)) {
      this.createComponent(config);
      // react-sizeme waited for some later render to apply the new config
      this.forceUpdate();
    }
  }

  createComponent = (config: any) => {
    this.SizeAware = withSize(config)(({ children }: any) => children);
  };

  onSize = (size: any) => this.setState({ size });

  render() {
    const { SizeAware } = this;
    const render = this.props.children || this.props.render;
    return React.createElement(SizeAware, { onSize: this.onSize }, render({ size: this.state.size }));
  }
}

const sizeMe = Object.assign(withSize, { SizeMe, withSize });

export = sizeMe;
