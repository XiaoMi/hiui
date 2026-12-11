import { flattenTree, getLeafChildren, isLeaf } from '../src'

interface TestNode {
  id: string | number
  children?: TestNode[]
  isLeaf?: boolean
}

describe('terminal nodes with empty children arrays', () => {
  describe('isLeaf', () => {
    it.each([
      ['absent children', { id: 'leaf' }, true],
      ['default empty children', { id: 'leaf', children: [] }, true],
      ['explicit terminal empty children', { id: 'leaf', children: [], isLeaf: true }, true],
      ['pending empty children', { id: 'pending', children: [], isLeaf: false }, false],
      ['ordinary branch', { id: 'branch', children: [{ id: 'leaf' }] }, false],
      ['explicit branch', { id: 'branch', children: [{ id: 'leaf' }], isLeaf: false }, false],
      ['explicit terminal flag', { id: 'leaf', children: [{ id: 'cached' }], isLeaf: true }, true],
      ['zero identifier with empty children', { id: 0, children: [] }, true],
    ] as [string, TestNode, boolean][])('%s', (_name, input, expected) => {
      expect(Boolean(isLeaf(input))).toBe(expected)
    })
  })

  describe('getLeafChildren', () => {
    it.each([
      ['absent children', { id: 'leaf' }, ['leaf']],
      ['default empty children', { id: 'leaf', children: [] }, ['leaf']],
      ['explicit terminal empty children', { id: 'leaf', children: [], isLeaf: true }, ['leaf']],
      ['pending empty children', { id: 'pending', children: [], isLeaf: false }, []],
      ['ordinary child leaves', { id: 'branch', children: [{ id: 'a' }, { id: 'b' }] }, ['a', 'b']],
      [
        'mixed absent and empty child arrays',
        { id: 'branch', children: [{ id: 'a', children: [] }, { id: 'b' }] },
        ['a', 'b'],
      ],
      [
        'nested leaves beside a pending branch',
        {
          id: 'root',
          children: [
            { id: 'group', children: [{ id: 'a', children: [] }] },
            { id: 'pending', children: [], isLeaf: false },
            { id: 'b' },
          ],
        },
        ['a', 'b'],
      ],
      [
        'explicit branch with actual children',
        { id: 'branch', isLeaf: false, children: [{ id: 'a' }, { id: 'b' }] },
        ['a', 'b'],
      ],
      [
        'branch containing only a pending child',
        {
          id: 'branch',
          children: [{ id: 'pending', children: [], isLeaf: false }],
        },
        [],
      ],
    ] as [string, TestNode, (string | number)[]][])('%s', (_name, input, expected) => {
      const before = JSON.parse(JSON.stringify(input))

      expect(getLeafChildren(input).map((node) => node.id)).toEqual(expected)
      expect(input).toEqual(before)
    })

    it('keeps original terminal node identities in traversal order', () => {
      const first = { id: 'first', children: [] }
      const second = { id: 'second' }
      const root = {
        id: 'root',
        children: [{ id: 'group', children: [first] }, second],
      }
      const result = getLeafChildren(root)

      expect(result).toHaveLength(2)
      expect(result[0]).toBe(first)
      expect(result[1]).toBe(second)
    })
  })

  describe('flattened column metadata consumed by Table', () => {
    const columns = () => [
      {
        id: 'group',
        children: [
          { id: 'a', children: [] },
          { id: 'b', children: [] },
        ],
      },
      { id: 'c' },
    ]

    it('includes every terminal column in the leaf list', () => {
      const flatted = flattenTree(columns())

      expect(flatted.filter((column) => isLeaf(column)).map((column) => column.id)).toEqual([
        'a',
        'b',
        'c',
      ])
    })

    it('counts terminal children for the grouped header span', () => {
      const flatted = flattenTree(columns())

      expect(getLeafChildren(flatted[0])).toHaveLength(2)
    })
  })
})
