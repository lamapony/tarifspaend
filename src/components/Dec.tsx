/**
 * A number aligned on its decimal comma in a right-aligned column: the integer part ends at the same x on every row and
 * the fraction gets a fixed width (`frac` digits). The text is unchanged (textContent stays e.g. "0,955573"), so
 * published values keep every published decimal. Non-numeric text ("Mangler", "Ikke offentliggjort") is printed as is.
 */
export function Dec({ v, frac }: { v: string; frac: number }) {
  if (!/^-?[\d.]+(,\d+)?$/.test(v)) return <>{v}</>;
  const i = v.indexOf(",");
  // nowrap: in a narrow cell the integer part and the fraction must never land on two lines ("0" over ",1864").
  return (
    <span className="whitespace-nowrap">
      {i < 0 ? v : v.slice(0, i)}
      <span className="inline-block text-left" style={{ minWidth: `${frac + 0.5}ch` }}>
        {i < 0 ? "" : v.slice(i)}
      </span>
    </span>
  );
}

/** Digits after the comma, for sizing a column of Dec values. */
export const fracLen = (v: string) => (/,(\d+)$/.exec(v)?.[1].length ?? 0);
