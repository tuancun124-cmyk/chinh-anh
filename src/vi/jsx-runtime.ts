import * as React from 'react/jsx-runtime'
import { translateProps } from './translate'

export type { JSX } from 'react/jsx-runtime'
export const Fragment = React.Fragment
export const jsx: typeof React.jsx = (type, props, key) => React.jsx(type, translateProps(type, props), key)
export const jsxs: typeof React.jsxs = (type, props, key) => React.jsxs(type, translateProps(type, props), key)
