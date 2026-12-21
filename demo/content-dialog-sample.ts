/* ContentDialogPage.xaml.cs: the page's two examples build their dialogs in code --
   ContentDialogExample.xaml carries the title, the three button labels and the body
   both dialogs share, and ShowDialog_Click (:26-61) / ShowDialogNoDefault_Click
   (:63-97) write the outcome into the named result TextBlock. The dump keeps the
   trigger buttons and the result blocks but no dialog content -- the dialogs live in
   files the XBF never saw -- so the binder builds them the way the gallery does. */

type Action = [label: string, result: string];

const DIALOGS: Array<{
  trigger: string;
  result: string;
  heading: string;
  focusPrimary: boolean;
  actions: Action[];
}> = [
  {
    trigger: "ShowDialog",
    result: "DialogResult",
    heading: "Save your work?", // ContentDialogExample.xaml:6
    focusPrimary: true, // DefaultButton=Primary, ContentDialogPage.xaml.cs:37
    actions: [
      ["Save", "User saved their work"], // :34, :50-52
      ["Don't Save", "User did not save their work"], // :35, :54-56
      ["Cancel", "User cancelled the dialog"], // :36, :58-60
    ],
  },
  {
    trigger: "ShowDialogNoDefault",
    result: "DialogResultNoDefault",
    heading: "Replace file?", // :66
    focusPrimary: false, // DefaultButton=None, :70
    actions: [
      ["Replace", "User replaced the file"], // :67, :85-87
      ["Keep", "User kept the file"], // :68, :89-91
      ["Cancel", "User cancelled the dialog"], // :69, :93-95
    ],
  },
];

export function bindContentDialogSample(root: HTMLElement, names: Map<string, HTMLElement>) {
  for (const spec of DIALOGS) {
    const trigger = names.get(spec.trigger);
    const output = names.get(spec.result);
    if (!trigger || !output) continue;

    const dialog = document.createElement("winui-content-dialog");
    dialog.heading = spec.heading;

    /* ContentDialogExample.xaml:12-16 -- the body both dialogs share. */
    const body = document.createElement("winui-stack-panel");
    const lorem = document.createElement("winui-text-block");
    lorem.textContent = "Lorem ipsum dolor sit amet, adipisicing elit.";
    const cloud = document.createElement("winui-checkbox");
    cloud.textContent = "Upload your content to the cloud.";
    body.append(lorem, cloud);
    dialog.append(body);

    /* The framework lays the three buttons out as equal * columns with 8px spacers
       (ContentDialog_themeresources.xaml:250-254, ContentDialogButtonSpacing), Primary
       leftmost in LTR -- the template's column assignments and the platform guideline
       agree. The buttons slot straight into the component's actions row -- an
       intermediate wrapper would become the row's only flex item and the trio would
       lose the equal share -- and flex 1 gives each the * column's width. */
    const buttons = spec.actions.map(([label, text]) => {
      const button = document.createElement("winui-button");
      const content = document.createElement("span");
      content.textContent = label;
      button.append(content);
      button.slot = "actions";
      button.style.flex = "1";
      button.addEventListener("click", () => {
        dialog.hidden = true;
        output.textContent = text;
      });
      dialog.append(button);
      return button;
    });

    /* SetDialogResultText (:19-24) announces the outcome; a polite live region is the
       web's stand-in for the LiveRegionChanged event. */
    output.setAttribute("aria-live", "polite");

    root.append(dialog);
    trigger.addEventListener("click", () => {
      dialog.hidden = false;
      if (spec.focusPrimary) {
        dialog.updateComplete.then(() => buttons[0]?.focus());
      }
    });
    /* Escape runs the close button; the listener lives on the sample root so it dies
       with the page instead of piling up on the document. */
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !dialog.hidden) {
        dialog.hidden = true;
        output.textContent = spec.actions[2][1];
      }
    });
  }
}
