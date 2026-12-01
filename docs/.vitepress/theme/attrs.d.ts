import type { AriaAttributes } from 'vue'

// Vue forwards accessibility attributes to a component's root element.
declare module 'vue' {
  interface ComponentCustomProps extends AriaAttributes {}
}
