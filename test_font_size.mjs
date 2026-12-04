const html = '<font size="7">hello</font>';
console.log(html.replace(/<font[^>]*size=["']?7["']?[^>]*>(.*?)<\/font>/gi, '<span style="font-size: 40pt">$1</span>'));
