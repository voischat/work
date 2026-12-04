interface CallExpressionNode {
  callee: {
    type: string
    name?: string
  }
}

interface NoRefContext {
  report: (descriptor: { node: CallExpressionNode; message: string }) => void
}

const noRefRule = {
  meta: {
    docs: {
      description: 'Disallow the Vue ref() API; use shallowRef() or deepRef().',
    },
    schema: [],
  },
  create(context: NoRefContext) {
    return {
      CallExpression(node: CallExpressionNode) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'ref') {
          context.report({
            node,
            message: 'Usage of ref() is restricted. Use shallowRef() or deepRef() instead.',
          })
        }
      },
    }
  },
}

export default noRefRule
