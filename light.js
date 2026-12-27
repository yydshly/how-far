// 在画面出来之前先定好白天还是关灯，避免闪一下
try { document.documentElement.dataset.theme = localStorage.getItem('light') === 'dark' ? 'dark' : 'light'; } catch { document.documentElement.dataset.theme = 'light'; }
