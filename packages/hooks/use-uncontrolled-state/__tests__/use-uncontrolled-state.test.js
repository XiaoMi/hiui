const React = require('react')
const ReactDOM = require('react-dom')
const { act } = require('react-dom/test-utils')
const { useUncontrolledState } = require('../src')

function StateHarness({ defaultState = 0, controlledState, onChange, isEqual, updates }) {
  const [value, setValue] = useUncontrolledState(defaultState, controlledState, onChange, isEqual)

  return React.createElement(
    'button',
    {
      onClick: () => {
        updates.forEach(({ value, args = [] }) => setValue(value, ...args))
      },
    },
    String(value)
  )
}

describe('@hi-ui/use-uncontrolled-state', () => {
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
    const harness = React.createElement(StateHarness, props)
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

  it('composes functional updates and preserves callback arguments in one event', () => {
    const onChange = jest.fn()
    render({
      onChange,
      updates: [
        { value: (previous) => previous + 1, args: ['first'] },
        { value: (previous) => previous + 1, args: ['second'] },
      ],
    })

    click()

    expect(value()).toBe('2')
    expect(onChange.mock.calls).toEqual([
      [1, 'first'],
      [2, 'second'],
    ])
  })

  it('uses a replacement value for the next functional update in the same event', () => {
    const onChange = jest.fn()
    render({ onChange, updates: [{ value: 5 }, { value: (previous) => previous + 1 }] })

    click()

    expect(value()).toBe('6')
    expect(onChange.mock.calls).toEqual([[5], [6]])
  })

  it('keeps single functional updates correct across separate events', () => {
    const onChange = jest.fn()
    render({ onChange, updates: [{ value: (previous) => previous + 1 }] })

    click()
    expect(value()).toBe('1')
    click()

    expect(value()).toBe('2')
    expect(onChange.mock.calls).toEqual([[1], [2]])
  })

  it('keeps controlled state under parent authority throughout one event', () => {
    const onChange = jest.fn()
    render({
      controlledState: 0,
      onChange,
      updates: [{ value: (previous) => previous + 1 }, { value: (previous) => previous + 1 }],
    })

    click()

    expect(value()).toBe('0')
    expect(onChange.mock.calls).toEqual([[1], [1]])
  })

  it('uses the latest controlled value and callback after the parent rerenders', () => {
    const firstChange = jest.fn()
    const latestChange = jest.fn()
    const updates = [{ value: (previous) => previous + 1 }]
    render({ controlledState: 0, onChange: firstChange, updates })
    render({ controlledState: 10, onChange: latestChange, updates })

    click()

    expect(value()).toBe('10')
    expect(firstChange).not.toHaveBeenCalled()
    expect(latestChange.mock.calls).toEqual([[11]])
  })

  it('uses the latest callback for an uncontrolled update after rerender', () => {
    const firstChange = jest.fn()
    const latestChange = jest.fn()
    const updates = [{ value: (previous) => previous + 1 }]
    render({ onChange: firstChange, updates })
    render({ onChange: latestChange, updates })

    click()

    expect(value()).toBe('1')
    expect(firstChange).not.toHaveBeenCalled()
    expect(latestChange.mock.calls).toEqual([[1]])
  })

  it('compares against the latest accepted value when equality suppresses an update', () => {
    const onChange = jest.fn()
    render({
      isEqual: Object.is,
      onChange,
      updates: [{ value: 1 }, { value: 1 }, { value: (previous) => previous + 1 }],
    })

    click()

    expect(value()).toBe('2')
    expect(onChange.mock.calls).toEqual([[1], [2]])
  })

  it('reports each accepted event update once under StrictMode', () => {
    const onChange = jest.fn()
    render(
      {
        onChange,
        updates: [{ value: (previous) => previous + 1 }, { value: (previous) => previous + 1 }],
      },
      true
    )

    click()

    expect(value()).toBe('2')
    expect(onChange.mock.calls).toEqual([[1], [2]])
  })

  it('preserves internal state while temporarily controlled', () => {
    const onChange = jest.fn()
    const updates = [{ value: (previous) => previous + 1 }]
    render({ onChange, updates })
    click()
    expect(value()).toBe('1')

    render({ controlledState: 8, onChange, updates })
    click()
    expect(value()).toBe('8')

    render({ onChange, updates })
    expect(value()).toBe('1')
    click()

    expect(value()).toBe('2')
    expect(onChange.mock.calls).toEqual([[1], [9], [2]])
  })

  it('supports a lazy default state initializer', () => {
    const onChange = jest.fn()
    render({ defaultState: () => 5, onChange, updates: [{ value: (previous) => previous + 1 }] })

    click()

    expect(value()).toBe('6')
    expect(onChange.mock.calls).toEqual([[6]])
  })
})
