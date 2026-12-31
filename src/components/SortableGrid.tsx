import { useEffect, useRef, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PageTile from './PageTile';
import { TrashIcon } from './icons';

interface SortableGridProps<T extends { id: string }> {
  items: T[];
  /** Name of an item for screen reader announcements. */
  nameOf: (item: T) => string;
  onReorder: (items: T[]) => void;
  /** Renders the item as a {@link SortableTile}. */
  children: (item: T, position: number) => ReactNode;
}

/** A grid whose tiles can be reordered by mouse, touch or keyboard. */
export function SortableGrid<T extends { id: string }>({
  items,
  nameOf,
  onReorder,
  children,
}: SortableGridProps<T>) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Tiles fill the screen on a phone, so a swipe has to scroll and only a
    // short press starts a drag.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const list = useRef<HTMLUListElement>(null);
  const removedAt = useRef<number | null>(null);
  const announcedPickup = useRef(false);

  // Removing a tile removes the focused button with it. Without this, keyboard
  // users would start again from the top of the page.
  useEffect(() => {
    if (removedAt.current === null) return;
    const buttons = list.current?.querySelectorAll<HTMLElement>('[data-remove]');
    buttons?.[Math.min(removedAt.current, buttons.length - 1)]?.focus();
    removedAt.current = null;
  }, [items]);

  const indexOf = (id: UniqueIdentifier) => items.findIndex((item) => item.id === id);
  const place = (id: UniqueIdentifier) => `position ${indexOf(id) + 1} of ${items.length}`;
  const name = (id: UniqueIdentifier) => {
    const item = items[indexOf(id)];
    return item ? nameOf(item) : 'Item';
  };

  const announcements: Announcements = {
    // Announced from the first onDragOver instead: arrow keys only work once
    // dnd-kit has measured the grid, and that is when it fires.
    onDragStart() {
      announcedPickup.current = false;
      return undefined;
    },
    onDragOver({ active, over }) {
      if (!over) return undefined;
      if (announcedPickup.current) return `Moved to ${place(over.id)}.`;
      announcedPickup.current = true;
      return `Picked up ${name(active.id)} at ${place(over.id)}.`;
    },
    onDragEnd: ({ active, over }) => `Dropped ${name(active.id)} at ${place((over ?? active).id)}.`,
    onDragCancel: ({ active }) => `Cancelled. ${name(active.id)} is back at ${place(active.id)}.`,
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = indexOf(active.id);
    const to = indexOf(over.id);
    if (from !== -1 && to !== -1) onReorder(arrayMove(items, from, to));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements }}
    >
      <SortableContext items={items} strategy={rectSortingStrategy}>
        <ul
          ref={list}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5"
          onClickCapture={(e) => {
            const button = (e.target as Element).closest('[data-remove]');
            if (!button) return;
            const buttons = [...e.currentTarget.querySelectorAll('[data-remove]')];
            removedAt.current = buttons.indexOf(button);
          }}
        >
          {items.map((item, i) => children(item, i + 1))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

interface SortableTileProps {
  id: string;
  /** 1-based position shown to the user. */
  position: number;
  /** File name under the preview. */
  caption: string;
  handleLabel: string;
  /** Shape of the preview, as a Tailwind aspect class. */
  aspect: string;
  removeLabel: string;
  onRemove: (id: string) => void;
  children: ReactNode;
}

export function SortableTile({
  id,
  position,
  caption,
  handleLabel,
  aspect,
  removeLabel,
  onRemove,
  children,
}: SortableTileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  return (
    <PageTile
      innerRef={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      lifted={isDragging}
      preview={
        // The whole preview is the drag handle; keyboard-operable via dnd-kit. The
        // select and callout rules stop a long press from opening the phone's image menu.
        <button
          type="button"
          className={`block w-full cursor-grab touch-manipulation bg-raised p-2 select-none focus-visible:-outline-offset-2 active:cursor-grabbing [-webkit-touch-callout:none] ${aspect}`}
          aria-label={`${handleLabel}. Drag to reorder.`}
          {...attributes}
          {...listeners}
        >
          {children}
        </button>
      }
      caption={
        <span className="truncate" title={caption}>
          <span className="font-semibold tabular-nums text-ink">{position}</span> {caption}
        </span>
      }
      actions={
        <button
          type="button"
          data-remove
          onClick={() => onRemove(id)}
          className="icon-button hover:bg-danger-soft hover:text-danger"
          aria-label={removeLabel}
        >
          <TrashIcon />
        </button>
      }
    />
  );
}
