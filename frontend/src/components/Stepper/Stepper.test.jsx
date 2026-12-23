import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import Stepper from "./Stepper.jsx";

function Harness({ initial = 3, onChange = () => {}, ...props }) {
	const [value, setValue] = useState(initial);
	return (
		<Stepper
			label="Sets"
			value={value}
			min={1}
			max={20}
			step={1}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
			{...props}
		/>
	);
}

describe("Stepper", () => {
	it("steps up and down", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Increase sets" }));
		expect(onChange).toHaveBeenLastCalledWith(4);
		await userEvent.click(screen.getByRole("button", { name: "Decrease sets" }));
		expect(onChange).toHaveBeenLastCalledWith(3);
		expect(screen.getByLabelText("Sets")).toHaveValue(3);
	});

	it("can't go past its limits", () => {
		render(<Harness initial={1} />);
		expect(screen.getByRole("button", { name: "Decrease sets" })).toBeDisabled();
	});

	it("clamps a typed value when you leave the box", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		const box = screen.getByLabelText("Sets");
		await userEvent.clear(box);
		await userEvent.type(box, "999");
		await userEvent.tab();
		expect(onChange).toHaveBeenLastCalledWith(20);
		expect(box).toHaveValue(20);
	});

	it("puts back the last value if the box is left empty", async () => {
		render(<Harness />);
		const box = screen.getByLabelText("Sets");
		await userEvent.clear(box);
		await userEvent.tab();
		expect(box).toHaveValue(3);
	});

	it("steps weight by 5 and shows the unit", async () => {
		const onChange = vi.fn();
		render(<Harness label="Weight" initial={0} min={0} max={2000} step={5} unit="lb" onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Increase weight" }));
		expect(onChange).toHaveBeenLastCalledWith(5);
		expect(screen.getByText("lb")).toBeInTheDocument();
	});
});
