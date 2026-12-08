// Runs before the styles, so a page opened with night shift on never flashes light. js/night.js does the rest.
try {
  if (localStorage.getItem('boar.night.v1') === 'on') {
    document.documentElement.setAttribute('data-night', '');
    document.querySelector('meta[name="theme-color"]').content = '#15120F';
    document.querySelector('meta[name="color-scheme"]').content = 'dark';
  }
} catch (e) { /* storage is blocked: stay light */ }
