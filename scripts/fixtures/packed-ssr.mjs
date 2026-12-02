import assert from 'node:assert/strict'
import { useOscillator as useReactOscillator } from '@ez-web-audio/react'
import { useSound as useVueSound } from '@ez-web-audio/vue'
import { createElement } from 'react'
import { renderToString as renderReact } from 'react-dom/server'
import { createSSRApp, h } from 'vue'
import { renderToString as renderVue } from 'vue/server-renderer'

function ReactButton() {
  const { instance, loading } = useReactOscillator()
  assert.equal(instance, null)
  assert.equal(loading, false)
  return createElement('button', null, 'Play')
}
const vue = createSSRApp({
  setup() {
    const { instance, loading } = useVueSound()
    assert.equal(instance.value, null)
    assert.equal(loading.value, false)
    return () => h('button', 'Play')
  },
})
assert.equal(renderReact(createElement(ReactButton)), '<button>Play</button>')
assert.equal(await renderVue(vue), '<button>Play</button>')
