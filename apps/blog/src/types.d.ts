import type { BasicAttributes, PseudoPrefix } from "@unocss/preset-attributify";

type LightAttributifyNames =
  | BasicAttributes
  | `${PseudoPrefix}:${BasicAttributes}`;

type LightAttributifyAttributes = Partial<
  Record<LightAttributifyNames, string | boolean>
>;

declare global {
  namespace astroHTML.JSX {
    interface HTMLAttributes extends LightAttributifyAttributes {}
  }
}

declare module "react" {
  interface HTMLAttributes<T> extends LightAttributifyAttributes {}
}

declare module "solid-js" {
  namespace JSX {
    interface HTMLAttributes<T> extends LightAttributifyAttributes {}
  }
}
