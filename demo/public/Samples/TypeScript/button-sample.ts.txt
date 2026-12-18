/** ButtonPage.xaml.cs Button_Click: report the named Button1/Button2 in its matching output. */
export function bindButtonSample(names: Map<string, HTMLElement>) {
  for (const index of [1, 2]) {
    const name = `Button${index}`;
    const button = names.get(name);
    const output = names.get(`Control${index}Output`);
    if (!button || !output) continue;
    button.addEventListener("click", () => {
      output.textContent = `You clicked: ${name}`;
    });
  }
}
