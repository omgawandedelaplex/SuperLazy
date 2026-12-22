const FIELD =
  "rounded-xl border border-stone-300 bg-white px-4 text-stone-900 placeholder:text-stone-500 focus:border-[#0f6b5e] focus:outline-none focus:ring-2 focus:ring-[#0f6b5e]/20";

export default function WorkspaceSelector({
  organizations,
  organizationId,
  saving,
  onWorkspaceChange,
}) {
  const selectedOrganization = organizations.find(
    (organization) => organization.id === organizationId
  );

  return (
    <div className="mt-5 max-w-sm">
      <label
        htmlFor="workspace"
        className="mb-1.5 block text-sm font-medium text-stone-700"
      >
        Workspace
      </label>

      <select
        id="workspace"
        value={organizationId}
        onChange={onWorkspaceChange}
        disabled={saving}
        className={`min-h-11 w-full ${FIELD}`}
      >
        <option value="">Personal</option>
        {organizations.map((organization) => (
          <option
            key={organization.id}
            value={organization.id}
          >
            {organization.name} ({organization.role})
          </option>
        ))}
      </select>

      <p className="mt-1.5 text-xs text-stone-500">
        {selectedOrganization
          ? `Saving to ${selectedOrganization.name}`
          : "Saving to your personal workspace"}
      </p>
    </div>
  );
}
