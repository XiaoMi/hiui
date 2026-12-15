const React = require('react')
const ReactDOM = require('react-dom')
const { act } = require('react-dom/test-utils')
const { useUncontrolledToggle } = require('../src')

function ToggleHarness({ actions: actionNames, ...props }) {
  const [visible, actions] = useUncontrolledToggle(props)

  return React.createElement(
    'button',
    { onClick: () => actionNames.forEach((name) => actions[name]()) },
    String(visible)
  )
}

describe('@hi-ui/use-toggle', () => {
  let container

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    act(() => {
      ReactDOM.unmountComponentAtNode(container)
    })
    document.body.removeChild(container)
  })

  const render = (props, strictMode = false) => {
    const harness = React.createElement(ToggleHarness, props)
    act(() => {
      ReactDOM.render(
        strictMode ? React.createElement(React.StrictMode, null, harness) : harness,
        container
      )
    })
  }

  const click = () => {
    act(() => {
      container.querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
  }

  const value = () => container.querySelector('button').textContent

  it('composes two not actions and reports both transitions in one event', () => {
    const onOpen = jest.fn()
    const onClose = jest.fn()
    const onToggle = jest.fn()
    render({ defaultVisible: false, onOpen, onClose, onToggle, actions: ['not', 'not'] })

    click()

    expect(value()).toBe('false')
    expect(onToggle.mock.calls).toEqual([[true], [false]])
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('reports each event transition once under StrictMode', () => {
    const onOpen = jest.fn()
    const onClose = jest.fn()
    const onToggle = jest.fn()
    render({ onOpen, onClose, onToggle, actions: ['not', 'not'] }, true)

    click()

    expect(value()).toBe('false')
    expect(onToggle.mock.calls).toEqual([[true], [false]])
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores toggle actions while disabled', () => {
    const onOpen = jest.fn()
    const onClose = jest.fn()
    const onToggle = jest.fn()
    render({ disabled: true, onOpen, onClose, onToggle, actions: ['not', 'on', 'off'] })

    click()

    expect(value()).toBe('false')
    expect(onToggle).not.toHaveBeenCalled()
    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps controlled visibility under parent authority in one event', () => {
    const onOpen = jest.fn()
    const onClose = jest.fn()
    const onToggle = jest.fn()
    render({ visible: false, onOpen, onClose, onToggle, actions: ['not', 'not'] })

    click()

    expect(value()).toBe('false')
    expect(onToggle.mock.calls).toEqual([[true], [true]])
    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('uses the latest controlled visibility and transition callbacks', () => {
    const firstToggle = jest.fn()
    const latestToggle = jest.fn()
    const latestClose = jest.fn()
    render({ visible: false, onToggle: firstToggle, actions: ['not'] })
    render({ visible: true, onToggle: latestToggle, onClose: latestClose, actions: ['not'] })

    click()

    expect(value()).toBe('true')
    expect(firstToggle).not.toHaveBeenCalled()
    expect(latestToggle.mock.calls).toEqual([[false]])
    expect(latestClose).toHaveBeenCalledTimes(1)
  })

  it('toggles correctly across separate events', () => {
    const onToggle = jest.fn()
    render({ onToggle, actions: ['not'] })

    click()
    expect(value()).toBe('true')
    click()

    expect(value()).toBe('false')
    expect(onToggle.mock.calls).toEqual([[true], [false]])
  })

  it('compares against the accepted visibility when suppressing equal transitions', () => {
    const onOpen = jest.fn()
    const onClose = jest.fn()
    const onToggle = jest.fn()
    render({ isEqual: Object.is, onOpen, onClose, onToggle, actions: ['on', 'on', 'not'] })

    click()

    expect(value()).toBe('false')
    expect(onToggle.mock.calls).toEqual([[true], [false]])
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
