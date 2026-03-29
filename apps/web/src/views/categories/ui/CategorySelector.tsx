import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { createPortal } from "react-dom";

interface Category {
  id: string;
  name: string;
  parent_id: string | null;
}

interface CategorySelectorProps {
  categories: Category[];
  selected: Category[] | Category | null;
  onSelect: (categories: Category[]) => void;
  multiple?: boolean;
  placeholder?: string;
}

export function CategorySelector({ categories, selected, onSelect, multiple = false, placeholder = "Categorías" }: CategorySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Handle portal target for mobile backdrop/sheet
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");

  const selectedArray = Array.isArray(selected) ? selected : selected ? [selected] : [];

  // Filter categories based on search
  const filteredCategories = searchQuery.trim()
    ? categories.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : categories;

  const displayRootCategories = searchQuery.trim()
    ? filteredCategories // Flat list if searching
    : filteredCategories.filter(c => !c.parent_id); // Tree root if not searching

  const getChildren = (parentId: string) => categories.filter(c => c.parent_id === parentId);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery(""); // Reset search when closing
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      if (!dropdownRef.current) {
        return;
      }

      const target = event.target as Node;
      if (!dropdownRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside);

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
    };
  }, [isOpen]);

  // ... (existing click outside logic)

  const toggleCategory = (category: Category) => {
    if (multiple) {
      const isSelected = selectedArray.some(s => s.id === category.id);
      if (isSelected) {
        onSelect(selectedArray.filter(s => s.id !== category.id));
      } else {
        onSelect([...selectedArray, category]);
      }
      // Don't close on selection in multiple mode to allow picking more
    } else {
      const isSelected = selectedArray.some(s => s.id === category.id);
      if (isSelected) {
        onSelect([]);
      } else {
        onSelect([category]);
      }
      setIsOpen(false); // Close on single select mode
    }
  };

  const renderDropdownContent = () => (
    <>
      <div className="flex items-center justify-between p-3 md:p-4 pb-2 border-b border-dark-800 gap-3 flex-shrink-0 bg-dark-900/50 backdrop-blur-sm z-10">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar categoría..."
            className="w-full bg-dark-900 border border-dark-700 rounded-lg py-1.5 pl-8 pr-3 text-sm text-dark-100 placeholder:text-dark-500 focus:outline-none focus:border-primary-500/50"
            onClick={(e) => e.stopPropagation()}
            autoFocus={isOpen}
          />
          <svg className="w-4 h-4 text-dark-500 absolute left-2.5 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-2 -mr-2 text-dark-400 hover:text-dark-200"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="py-2 flex-1 overflow-y-auto min-h-0">
        {!searchQuery && (
          <>
            <CategoryOption
              icon="🌐"
              label="Ninguna"
              isSelected={selectedArray.length === 0}
              onClick={() => {
                onSelect([]);
                if (!multiple) setIsOpen(false);
              }}
            />
            <div className="border-t border-dark-700 my-2" />
          </>
        )}

        {filteredCategories.length === 0 ? (
          <div className="px-4 py-3 text-dark-500 text-sm text-center">No se encontraron categorías</div>
        ) : (
          displayRootCategories.map(category => (
            searchQuery.trim() ? (
              <CategoryOption
                key={category.id}
                icon="📄"
                label={category.name}
                isSelected={selectedArray.some(s => s.id === category.id)}
                onClick={() => toggleCategory(category)}
              />
            ) : (
              <CategorySelectorItem
                key={category.id}
                category={category}
                children={getChildren(category.id)}
                getChildren={getChildren}
                selected={selectedArray}
                onSelect={toggleCategory}
                level={0}
              />
            )
          ))
        )}
      </div>
    </>
  );

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        data-testid="category-selector-trigger"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 px-3 md:px-4 py-2 md:py-2.5 rounded-xl w-full min-h-[44px]",
          "bg-dark-800/50 border border-dark-700",
          "hover:bg-dark-700/50 hover:border-dark-600",
          "transition-all duration-200",
          isOpen && "border-primary-500/50 ring-1 ring-primary-500/20",
        )}
      >
        <svg className="w-4 h-4 text-dark-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
          />
        </svg>

        {selectedArray.length > 0 ? (
          <div className="flex flex-wrap gap-1 flex-1 overflow-hidden">
            {selectedArray.map(s => (
              <Badge key={s.id} variant="secondary" size="sm" className="truncate max-w-[100px]">
                {s.name}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-dark-400 flex-1 text-left truncate text-sm md:text-base">{placeholder}</span>
        )}

        <svg
          className={cn("w-4 h-4 text-dark-400 transition-transform duration-200 flex-shrink-0", isOpen && "rotate-180")}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Mobile Backdrop & Sheet */}
      {isOpen && mounted && createPortal(
        <div className="fixed inset-0 z-[100] md:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 top-auto bg-dark-900 rounded-t-2xl border-t border-dark-700 shadow-2xl h-[85vh] flex flex-col w-full animate-slide-in-bottom safe-area-pb overflow-hidden">
            {renderDropdownContent()}
          </div>
        </div>,
        document.body
      )}

      {/* Desktop Dropdown */}
      {isOpen && (
        <div
          data-testid="category-selector-dropdown"
          className={cn(
            "hidden md:flex flex-col",
            "absolute left-0 mt-2 w-full rounded-xl z-[100] max-h-80 overflow-hidden",
            "bg-dark-800/95 backdrop-blur-xl border border-dark-700 shadow-2xl",
            "animate-fade-in",
          )}
        >
          {renderDropdownContent()}
        </div>
      )}
    </div>
  );
}

interface CategoryOptionProps {
  icon: string;
  label: string;
  isSelected: boolean;
  onClick: () => void;
  level?: number;
  childCount?: number;
}

function CategoryOption({ icon, label, isSelected, onClick, level = 0, childCount }: CategoryOptionProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full px-4 py-3 md:py-2 text-left transition-colors flex items-center gap-3 md:gap-2", // Larger touch target
        "min-h-[48px] md:min-h-[36px]", // Explicit min-height for touch
        isSelected ? "bg-primary-500/15 text-primary-400" : "text-dark-200 hover:bg-dark-700/50",
      )}
      style={{ paddingLeft: `${16 + level * 16}px` }}
    >
      <span className="text-xl md:text-lg">{icon}</span>
      <span className="truncate flex-1 text-sm md:text-base">{label}</span>
      {isSelected && (
        <svg className="w-5 h-5 md:w-4 md:h-4 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      )}
      {childCount !== undefined && childCount > 0 && (
        <Badge variant="outline" size="sm" className="text-dark-500">
          +{childCount}
        </Badge>
      )}
    </button>
  );
}

interface CategorySelectorItemProps {
  category: Category;
  children: Category[];
  getChildren: (parentId: string) => Category[];
  selected: Category[];
  onSelect: (category: Category) => void;
  level: number;
}

function CategorySelectorItem({
  category,
  children,
  getChildren,
  selected,
  onSelect,
  level,
}: CategorySelectorItemProps) {
  const isSelected = selected.some(s => s.id === category.id);
  const hasChildren = children.length > 0;

  return (
    <div>
      <CategoryOption
        icon={hasChildren ? "📂" : "📄"}
        label={category.name}
        isSelected={isSelected}
        onClick={() => onSelect(category)}
        level={level}
        childCount={hasChildren ? children.length : undefined}
      />

      {hasChildren &&
        children.map(child => (
          <CategorySelectorItem
            key={child.id}
            category={child}
            children={getChildren(child.id)}
            getChildren={getChildren}
            selected={selected}
            onSelect={onSelect}
            level={level + 1}
          />
        ))}
    </div>
  );
}
