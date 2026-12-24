import { SearchField } from "@heroui/react";

interface SidebarSearchProps {
    value: string;
    onChange: (value: string) => void;
}

export function SidebarSearch({ value, onChange }: SidebarSearchProps) {
    return (
        <div className="shrink-0 border-b border-border px-3 pb-2 pt-2">
            <SearchField fullWidth variant="secondary" className="w-full" aria-label="Search conversations and users" value={value} onChange={onChange}>
                <SearchField.Group className="rounded-xl">
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder="Search" />
                    {value && <SearchField.ClearButton />}
                </SearchField.Group>
            </SearchField>
        </div>
    );
}
