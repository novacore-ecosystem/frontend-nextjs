import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SecretField } from "../../src/components/composed/secret-field";

describe("SecretField", () => {
    it("shows the masked value locked and sends nothing", () => {
        const onChange = vi.fn();
        render(<SecretField maskedValue="***345" onChange={onChange} />);

        const input = screen.getByDisplayValue("***345");
        expect(input).toBeDisabled();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("emits the new value only once typed twice and equal", () => {
        const onChange = vi.fn();
        render(<SecretField maskedValue="***345" onChange={onChange} />);

        fireEvent.click(screen.getByText("Enter new value"));
        fireEvent.change(screen.getByLabelText("New value"), {
            target: { value: "s3cret" },
        });
        expect(onChange).toHaveBeenLastCalledWith(undefined);

        fireEvent.change(screen.getByLabelText("Confirm new value"), {
            target: { value: "s3cret" },
        });
        expect(onChange).toHaveBeenLastCalledWith("s3cret");
    });

    it("flags a mismatch and does not emit", () => {
        const onChange = vi.fn();
        render(<SecretField maskedValue="***345" onChange={onChange} />);

        fireEvent.click(screen.getByText("Enter new value"));
        fireEvent.change(screen.getByLabelText("New value"), {
            target: { value: "one" },
        });
        fireEvent.change(screen.getByLabelText("Confirm new value"), {
            target: { value: "two" },
        });

        expect(screen.getByRole("alert")).toHaveTextContent("do not match");
        expect(onChange).toHaveBeenLastCalledWith(undefined);
    });

    it("drops the new value when the user keeps the current one", () => {
        const onChange = vi.fn();
        render(<SecretField maskedValue="***345" onChange={onChange} />);

        fireEvent.click(screen.getByText("Enter new value"));
        fireEvent.click(screen.getByText("Keep current value"));

        expect(onChange).toHaveBeenLastCalledWith(undefined);
        expect(screen.getByDisplayValue("***345")).toBeDisabled();
    });
});
