import React from 'react'
import ReactDOM from 'react-dom'
import { act, Simulate } from 'react-dom/test-utils'
import { useFocus } from '../src/hooks/use-focus'
import { flattenTreeData, getTreeNodeEventData } from '../src/utils'

const NOOP = () => {}

function FocusHost({ data, selectedId = null, onSelect = NOOP, onCheck = NOOP }) {
  const nodes = React.useMemo(() => flattenTreeData(data), [data])
  const getRequiredProps = React.useCallback(
    (id) => ({
      expanded: false,
      checked: false,
      semiChecked: false,
      selected: id === selectedId,
      loading: false,
      focused: false,
    }),
    [selectedId]
  )
  const [, onKeyDown, onBlur, onFocus] = useFocus(
    getRequiredProps,
    nodes,
    selectedId,
    () => Promise.resolve(),
    onSelect,
    onCheck
  )

  return React.createElement(
    'ul',
    { onKeyDown, onBlur },
    nodes.map((node) =>
      React.createElement(
        'li',
        { key: node.id },
        React.createElement('div', {
          tabIndex: 0,
          'data-focus-node': node.id,
          onFocus: () => onFocus(getTreeNodeEventData(node, getRequiredProps(node.id))),
        })
      )
    )
  )
}

describe('Tree keyboard focus hook', () => {
  let container

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    act(() => {
      ReactDOM.unmountComponentAtNode(container)
    })
    container.remove()
  })

  const ids = [
    ['numeric zero', 0, 1],
    ['string zero', '0', '1'],
    ['nonzero numbers', 10, 11],
  ]

  function renderHost(firstId, secondId, props = {}) {
    act(() => {
      ReactDOM.render(
        React.createElement(FocusHost, {
          data: [
            { id: firstId, title: 'First node' },
            { id: secondId, title: 'Second node' },
          ],
          ...props,
        }),
        container
      )
    })
  }

  function focusNode(index) {
    const nodes = container.querySelectorAll('[data-focus-node]')
    expect(nodes).toHaveLength(2)
    act(() => {
      Simulate.focus(nodes[index])
    })
  }

  function pressKey(keyCode) {
    const host = container.querySelector('ul')
    expect(host).not.toBeNull()
    act(() => {
      Simulate.keyDown(host, { keyCode })
    })
  }

  it.each(ids)('moves down from the focused %s node', (_, firstId, secondId) => {
    const onSelect = jest.fn()
    renderHost(firstId, secondId, { onSelect })
    focusNode(0)

    pressKey(40)
    pressKey(13)

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].id).toBe(secondId)
  })

  it.each(ids)('selects the focused %s node with Enter', (_, firstId, secondId) => {
    const onSelect = jest.fn()
    renderHost(firstId, secondId, { onSelect })
    focusNode(0)

    pressKey(13)

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].id).toBe(firstId)
  })

  it.each(ids)('checks the focused %s node with Space', (_, firstId, secondId) => {
    const onCheck = jest.fn()
    renderHost(firstId, secondId, { onCheck })
    focusNode(0)

    pressKey(32)

    expect(onCheck).toHaveBeenCalledTimes(1)
    expect(onCheck.mock.calls[0][0].id).toBe(firstId)
    expect(onCheck.mock.calls[0][1]).toBe(true)
  })

  it.each(ids)('moves up to the %s node', (_, firstId, secondId) => {
    const onSelect = jest.fn()
    renderHost(firstId, secondId, { onSelect })
    focusNode(1)

    pressKey(38)
    pressKey(13)

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].id).toBe(firstId)
  })

  it('selects the focused zero ID when another node is selected', () => {
    const onSelect = jest.fn()
    renderHost(0, 1, { selectedId: 1, onSelect })
    focusNode(0)

    pressKey(13)

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].id).toBe(0)
  })
})
