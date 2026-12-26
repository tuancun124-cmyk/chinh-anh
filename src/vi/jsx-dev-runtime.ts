import * as React from 'react/jsx-dev-runtime'
import { missing, translateProps } from './translate'

type JsxDev = (type: unknown, props: unknown, ...rest: unknown[]) => unknown
const base = (React as unknown as { jsxDEV: JsxDev }).jsxDEV

export type { JSX } from 'react/jsx-runtime'
export const Fragment = React.Fragment
export const jsxDEV: JsxDev = (type, props, ...rest) => base(type, translateProps(type, props), ...rest)

if (typeof window !== 'undefined') Object.assign(window, { __chuaDich: missing })
