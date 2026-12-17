// Back-to-back footnote references ([^a][^b]) render as touching superscripts
// that read as one number ("12" instead of "1,2"). This inserts a superscript
// comma between them. References separated by any text are left alone.

function isFootnoteRef(node) {
  return (
    node?.type === 'element' &&
    node.tagName === 'sup' &&
    node.children?.some(
      (child) => child.type === 'element' && child.tagName === 'a' && 'dataFootnoteRef' in (child.properties ?? {}),
    )
  );
}

function separator() {
  return {
    type: 'element',
    tagName: 'sup',
    properties: { className: ['fn-sep'], ariaHidden: 'true' },
    children: [{ type: 'text', value: ',' }],
  };
}

function visit(node) {
  if (!node.children) return;
  const out = [];
  for (const child of node.children) {
    if (isFootnoteRef(child) && isFootnoteRef(out[out.length - 1])) out.push(separator());
    out.push(child);
    visit(child);
  }
  node.children = out;
}

export default function rehypeFootnoteSeparators() {
  return (tree) => visit(tree);
}
