import { htmlToMarkdown } from './export';

describe('htmlToMarkdown', () => {
  it('converts headings, marks, lists, tasks, quotes', () => {
    const md = htmlToMarkdown(
      '<h1>Title</h1><p>a <strong>bold</strong> and <em>it</em> <a href="https://x.y">link</a></p>' +
        '<ul><li><p>one</p></li><li><p>two</p></li></ul><ol><li><p>first</p></li></ol>' +
        '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox"><span></span></label><div><p>done</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>todo</p></div></li></ul>' +
        '<blockquote><p>wise</p></blockquote><hr>',
    );
    expect(md).toContain('# Title');
    expect(md).toContain('a **bold** and *it* [link](https://x.y)');
    expect(md).toContain('- one\n- two');
    expect(md).toContain('1. first');
    expect(md).toContain('- [x] done\n- [ ] todo');
    expect(md).toContain('> wise');
    expect(md).toContain('---');
  });
});
