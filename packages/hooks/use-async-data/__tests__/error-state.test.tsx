import React from 'react'
import ReactDOM from 'react-dom'
import { act } from 'react-dom/test-utils'
import { useAsyncData, UseAsyncDataProps } from '../src'

interface State {
  loading: boolean
  hasError: boolean
  onLoadData: (...args: unknown[]) => Promise<unknown>
}

function renderConsumer(props: UseAsyncDataProps<string>) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  let state!: State

  function Consumer(currentProps: UseAsyncDataProps<string>) {
    state = useAsyncData(currentProps)
    return null
  }

  const render = (currentProps: UseAsyncDataProps<string>) => {
    act(() => {
      ReactDOM.render(<Consumer {...currentProps} />, container)
    })
  }
  render(props)

  return {
    current: () => state,
    rerender: render,
    unmount: () => {
      act(() => {
        ReactDOM.unmountComponentAtNode(container)
      })
      container.remove()
    },
  }
}

const isString = (value: unknown): value is string => typeof value === 'string'

describe('useAsyncData error state', () => {
  test.each([new Error('loader failed'), 'loader failed'])(
    'reports synchronous loader error %p',
    async (error) => {
      const consumer = renderConsumer({
        loadData: () => {
          throw error
        },
        validate: isString,
      })
      try {
        let promise!: Promise<unknown>
        act(() => {
          promise = consumer.current().onLoadData()
        })
        await act(async () => {
          await expect(promise).rejects.toBe(error)
        })
        expect(consumer.current().hasError).toBe(true)
        expect(consumer.current().loading).toBe(false)
      } finally {
        consumer.unmount()
      }
    }
  )

  test('reports synchronous validation errors', async () => {
    const error = new Error('validator failed')
    const consumer = renderConsumer({
      loadData: 'value',
      validate: (_value: unknown): _value is string => {
        throw error
      },
    })
    try {
      await act(async () => {
        await expect(consumer.current().onLoadData()).rejects.toBe(error)
      })
      expect(consumer.current().hasError).toBe(true)
      expect(consumer.current().loading).toBe(false)
    } finally {
      consumer.unmount()
    }
  })

  test('recovers from a synchronous loader error on the next call', async () => {
    const error = new Error('first call failed')
    const loadData = jest
      .fn()
      .mockImplementationOnce(() => {
        throw error
      })
      .mockReturnValue('recovered')
    const consumer = renderConsumer({ loadData, validate: isString })
    try {
      await act(async () => {
        await expect(consumer.current().onLoadData()).rejects.toBe(error)
      })
      expect(consumer.current().hasError).toBe(true)
      await act(async () => {
        await expect(consumer.current().onLoadData()).resolves.toBe('recovered')
      })
      expect(consumer.current().hasError).toBe(false)
      expect(consumer.current().loading).toBe(false)
      expect(loadData).toHaveBeenCalledTimes(2)
    } finally {
      consumer.unmount()
    }
  })

  test('calls a synchronous loader immediately with the caller arguments', async () => {
    const loadData = jest.fn((value: string) => value)
    const consumer = renderConsumer({ loadData, validate: isString })
    try {
      let promise!: Promise<unknown>
      act(() => {
        promise = consumer.current().onLoadData('value')
        expect(loadData).toHaveBeenCalledWith('value')
      })
      await act(async () => {
        await expect(promise).resolves.toBe('value')
      })
      expect(consumer.current().hasError).toBe(false)
      expect(consumer.current().loading).toBe(false)
    } finally {
      consumer.unmount()
    }
  })

  test('retains asynchronous loading and success transitions', async () => {
    let resolveData!: (value: string) => void
    const promise = new Promise<string>((resolve) => {
      resolveData = resolve
    })
    const consumer = renderConsumer({ loadData: () => promise, validate: isString })
    try {
      let result!: Promise<unknown>
      act(() => {
        result = consumer.current().onLoadData()
      })
      expect(consumer.current().loading).toBe(true)
      expect(consumer.current().hasError).toBe(false)
      await act(async () => {
        resolveData('loaded')
        await expect(result).resolves.toBe('loaded')
      })
      expect(consumer.current().loading).toBe(false)
      expect(consumer.current().hasError).toBe(false)
    } finally {
      consumer.unmount()
    }
  })

  test('retains asynchronous rejection and its exact error', async () => {
    const error = new Error('async loader failed')
    const consumer = renderConsumer({ loadData: () => Promise.reject(error), validate: isString })
    try {
      await act(async () => {
        await expect(consumer.current().onLoadData()).rejects.toBe(error)
      })
      expect(consumer.current().hasError).toBe(true)
      expect(consumer.current().loading).toBe(false)
    } finally {
      consumer.unmount()
    }
  })

  test('retains invalid and undefined result errors', async () => {
    const consumer = renderConsumer({ loadData: undefined, validate: isString })
    try {
      await act(async () => {
        await expect(consumer.current().onLoadData()).rejects.toBeUndefined()
      })
      expect(consumer.current().hasError).toBe(true)
      consumer.rerender({
        loadData: 'invalid',
        validate: (value: unknown): value is string => false,
      })
      await act(async () => {
        await expect(consumer.current().onLoadData()).rejects.toThrow('Invalid Return')
      })
      expect(consumer.current().hasError).toBe(true)
    } finally {
      consumer.unmount()
    }
  })
})
