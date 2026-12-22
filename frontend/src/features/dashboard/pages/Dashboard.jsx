import useDashboardItems from "../hooks/useDashboardItems";
import DashboardHeader from "../components/DashboardHeader";
import SaveContentForm from "../components/SaveContentForm";
import LibraryHeader from "../components/LibraryHeader";
import LibraryFilters from "../components/LibraryFilters";
import LibraryGrid from "../components/LibraryGrid";
import LibraryEmptyState from "../components/LibraryEmptyState";
import Pagination from "../components/Pagination";
import SkeletonCard from "../components/SkeletonCard";

function Dashboard() {
  const dashboard = useDashboardItems();

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-stone-900">
      <main className="mx-auto max-w-6xl px-5 pb-10 pt-6">
        <DashboardHeader />

        <SaveContentForm
          fileInputRef={dashboard.fileInputRef}
          url={dashboard.url}
          note={dashboard.note}
          noteOpen={dashboard.noteOpen}
          pdfFile={dashboard.pdfFile}
          saving={dashboard.saving}
          onUrlChange={dashboard.handleUrlChange}
          onNoteChange={dashboard.setNote}
          onNoteToggle={() =>
            dashboard.setNoteOpen((open) => !open)
          }
          onFileSelect={dashboard.handleFileSelect}
          onRemoveFile={dashboard.handleRemoveFile}
          onSubmit={dashboard.handleSubmit}
        />

        {dashboard.error && (
          <p
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
            role="alert"
          >
            {dashboard.error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3">
          <LibraryHeader
            loading={dashboard.loading}
            totalItems={dashboard.totalItems}
            hasProcessing={dashboard.hasProcessing}
            processingCount={dashboard.processingCount}
          />

          <LibraryFilters
            activeFilter={dashboard.activeFilter}
            showControls={dashboard.showControls}
            query={dashboard.query}
            sort={dashboard.sort}
            onFilterChange={dashboard.handleFilterChange}
            onQueryChange={dashboard.setQuery}
            onSortChange={dashboard.setSort}
          />
        </div>

        {dashboard.loading ? (
          <div
            className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            role="status"
            aria-label="Loading your saved items"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : dashboard.items.length === 0 ? (
          !dashboard.error && (
            <LibraryEmptyState
              activeFilter={dashboard.activeFilter}
              hasSearchResults={true}
            />
          )
        ) : dashboard.visibleItems.length === 0 ? (
          <LibraryEmptyState
            activeFilter={dashboard.activeFilter}
            hasSearchResults={false}
          />
        ) : (
          <LibraryGrid items={dashboard.visibleItems} />
        )}

        {!dashboard.loading && (
          <Pagination
            page={dashboard.page}
            totalPages={dashboard.totalPages}
            onPrevious={dashboard.handlePreviousPage}
            onNext={dashboard.handleNextPage}
          />
        )}
      </main>
    </div>
  );
}

export default Dashboard;
