// Sends links to the old page's sections (for example #list-scans) to the same content on this page.
// The build replaces the map placeholder with {old: target} from build/legacy-anchors.json; an empty target means
// the top of the page. Any other link is left alone.
(function () {
  var map = __LEGACY_ANCHOR_MAP__;

  function lookup() {
    var name;
    try {
      name = decodeURIComponent(window.location.hash.slice(1));
    } catch (err) {
      return null;
    }
    return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : null;
  }

  function redirect(changed) {
    var target = lookup();
    if (target === null) return;
    var loc = window.location;
    window.history.replaceState(window.history.state, '', loc.pathname + loc.search + (target ? '#' + target : ''));
    if (!target) window.scrollTo(0, 0);
    // replaceState fires no event: tell the page (Redoc) that the hash changed, so it scrolls to the new target.
    if (changed) window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  redirect(false);
  window.addEventListener('hashchange', function () {
    redirect(true);
  });
})();
