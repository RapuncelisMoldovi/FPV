import { useState } from "react";
import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { ChoiceSelect } from "./choice-select";

const agent = createAgent();

function ControlledChoiceSelect() {
  const [value, setValue] = useState("");
  return (
    <ChoiceSelect
      label="Провод для подключения"
      value={value}
      onValueChange={setValue}
      options={[
        { value: "", label: "Выберите провод" },
        { value: "camera:2", label: "VIDEO" },
        { value: "camera:1", label: "GND" },
      ]}
    />
  );
}

test("an agent can find and change a named select", async () => {
  render(<ControlledChoiceSelect />);

  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  expect(components.map((entry) => entry.label)).toContain("Провод для подключения");

  const result = await agent.act({
    steps: [{ ref: "Провод для подключения", action: "setValue", args: ["VIDEO"] }],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(screen.getByRole("combobox", { name: "Провод для подключения" }).textContent).toContain("VIDEO");
});
