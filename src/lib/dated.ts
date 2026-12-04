// Date-dependent blocks on static pages. The HTML is built on asOf, but a notice that depends on the visitor's date used
// to appear only after the bundle mounted and pushed everything under it down. Instead the page prints one block per
// date range, all `hidden`, each marked with data-dated-from / data-dated-to, and this inline script (placed right
// after them, src/components/DatedScript.tsx) shows the block for the visitor's Danish date before the first paint.
// React then takes over with the same choice (useToday), so client-side navigation, which runs no inline script, ends
// in the same state. Without JavaScript nothing is shown, as before.

/**
 * The script: today's Danish date (never before asOf, as effectiveDate), then every dated block parsed so far is shown
 * or hidden, and every data-dated-days span gets the snapshot's age in days.
 */
export function datedScript(asOf: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error(`asOf is not a date: ${asOf}`);
  return (
    `(function(){var a="${asOf}",t=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Copenhagen",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());` +
    `if(t<a)t=a;var e=document.querySelectorAll("[data-dated-from]"),i;` +
    `for(i=0;i<e.length;i++){var f=e[i].getAttribute("data-dated-from"),u=e[i].getAttribute("data-dated-to");e[i].hidden=!(f<=t&&(!u||t<u))}` +
    `var n=String(Math.round((Date.parse(t+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/864e5)),d=document.querySelectorAll("[data-dated-days]");` +
    `for(i=0;i<d.length;i++)d[i].textContent=n})()`
  );
}
