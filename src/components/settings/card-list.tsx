import { useState } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, GripVertical } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { CardId } from '@/types/cards';

import type { CardListItem } from './types';

export type CardListProps = {
  items: CardListItem[];
  /** Turns all editing off (settings can't be saved on this server). */
  disabled?: boolean;
  onMove: (id: CardId, toIndex: number) => void;
  onVisibleChange: (id: CardId, visible: boolean) => void;
  /** The options editor of a card, shown when its row is expanded. */
  renderOptions: (item: CardListItem) => React.ReactNode;
  /** Reports keyboard or pointer dragging, so the panel can ignore Escape while a drag is cancelled. */
  onDraggingChange?: (dragging: boolean) => void;
};

type CardRowProps = {
  item: CardListItem;
  disabled?: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onVisibleChange: (visible: boolean) => void;
  children?: React.ReactNode;
};

/** The visibility checkbox, drawn as a switch (still a native checkbox for keyboard and screen readers). */
const switchClass =
  "relative h-4 w-7 shrink-0 cursor-pointer appearance-none rounded-full bg-track transition-colors before:absolute before:left-0.5 before:top-0.5 before:h-3 before:w-3 before:rounded-full before:bg-card before:shadow-sm before:transition-transform before:content-[''] checked:bg-primary checked:before:translate-x-3 disabled:cursor-default disabled:opacity-50";

/** One sortable row: drag handle, title, visibility switch and (if the card has options) an expander. */
const CardRow = ({ item, disabled, expanded, onToggleExpanded, onVisibleChange, children }: CardRowProps): React.JSX.Element => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled });
  const optionsId = `card-options-${item.id}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('border-t bg-popover first:border-t-0', isDragging && 'relative z-10 rounded-sm border-transparent shadow-lg ring-1 ring-primary/60')}
      data-card-setting={item.id}
    >
      <div className="flex h-9 items-center gap-1 px-1 hover:bg-muted/60">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="flex h-7 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted-foreground hover:text-foreground disabled:cursor-default disabled:opacity-40 active:cursor-grabbing"
          aria-label={`Reorder ${item.title}`}
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className={cn('truncate text-[13px] font-medium', !item.visible && 'text-muted-foreground')}>{item.title}</span>
            {!item.configured ? (
              <span className="readout truncate text-[11px] text-warn" title="Set this card's variables on the server (see .env.example)">
                not configured (see .env.example)
              </span>
            ) : null}
          </span>
          <input
            type="checkbox"
            className={switchClass}
            checked={item.visible}
            disabled={disabled}
            onChange={(event) => onVisibleChange(event.target.checked)}
          />
        </label>
        {item.hasOptions ? (
          <button
            type="button"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground aria-expanded:text-primary"
            aria-label={`${item.title} options`}
            aria-expanded={expanded}
            aria-controls={optionsId}
            onClick={onToggleExpanded}
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
          </button>
        ) : (
          <span className="w-7 shrink-0" aria-hidden="true" />
        )}
      </div>
      {expanded ? (
        <div id={optionsId} className="pb-2 pl-7 pr-1 pt-0.5">
          {children}
        </div>
      ) : null}
    </li>
  );
};

/**
 * The cards in display order. Drag a row by its handle with a mouse or finger, or focus the handle
 * and use Space, the arrow keys and Space again (Escape cancels).
 */
export const CardList = ({ items, disabled, onMove, onVisibleChange, renderOptions, onDraggingChange }: CardListProps): React.JSX.Element => {
  const [expanded, setExpanded] = useState<CardId | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const titleOf = (id: unknown): string => items.find((item) => item.id === id)?.title ?? String(id);
  const positionOf = (id: unknown): number => items.findIndex((item) => item.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}, position ${positionOf(active.id)} of ${items.length}.`,
    onDragOver: ({ active, over }) => (over ? `${titleOf(active.id)} is over position ${positionOf(over.id)} of ${items.length}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${titleOf(active.id)} dropped at position ${positionOf(over.id)} of ${items.length}.` : `${titleOf(active.id)} dropped.`),
    onDragCancel: ({ active }) => `Reordering cancelled. ${titleOf(active.id)} is back at position ${positionOf(active.id)}.`
  };

  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    onDraggingChange?.(false);
    if (over && active.id !== over.id) {
      onMove(active.id as CardId, items.findIndex((item) => item.id === over.id));
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'To reorder, press Space, move with the arrow keys, then press Space to drop or Escape to cancel.'
        }
      }}
      onDragStart={() => onDraggingChange?.(true)}
      onDragEnd={onDragEnd}
      onDragCancel={() => onDraggingChange?.(false)}
    >
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <ul className="rounded-md border" aria-label="Cards in display order">
          {items.map((item) => (
            <CardRow
              key={item.id}
              item={item}
              disabled={disabled}
              expanded={expanded === item.id}
              onToggleExpanded={() => setExpanded((current) => (current === item.id ? null : item.id))}
              onVisibleChange={(visible) => onVisibleChange(item.id, visible)}
            >
              {expanded === item.id ? renderOptions(item) : null}
            </CardRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
};
