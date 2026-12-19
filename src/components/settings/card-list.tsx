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

/** One sortable row: drag handle, title, visibility switch and (if the card has options) an expander. */
const CardRow = ({ item, disabled, expanded, onToggleExpanded, onVisibleChange, children }: CardRowProps): React.JSX.Element => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled });
  const optionsId = `card-options-${item.id}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('bg-card', isDragging && 'relative z-10 outline outline-1 outline-frame')}
      data-card-setting={item.id}
    >
      <div className="flex items-center gap-[1ch] py-0.5 text-sm hover:bg-muted">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="flex h-7 w-[3ch] shrink-0 cursor-grab touch-none items-center justify-center font-bold text-muted-foreground hover:bg-foreground hover:text-background disabled:cursor-default disabled:opacity-40 active:cursor-grabbing"
          aria-label={`Reorder ${item.title}`}
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true">::</span>
        </button>
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-[1ch]">
          <input
            type="checkbox"
            className="tui-check"
            checked={item.visible}
            disabled={disabled}
            onChange={(event) => onVisibleChange(event.target.checked)}
          />
          <span className={cn('min-w-0', !item.visible && 'text-muted-foreground')}>
            {item.title}
            {!item.configured ? <span className="ml-[1ch] text-xs text-muted-foreground">not configured (see .env.example)</span> : null}
          </span>
        </label>
        {item.hasOptions ? (
          <button
            type="button"
            className="flex h-7 w-[4ch] shrink-0 cursor-pointer items-center justify-center whitespace-pre text-muted-foreground hover:bg-foreground hover:text-background"
            aria-label={`${item.title} options`}
            aria-expanded={expanded}
            aria-controls={optionsId}
            onClick={onToggleExpanded}
          >
            <span aria-hidden="true">{expanded ? '[-]' : '[+]'}</span>
          </button>
        ) : (
          <span className="w-[4ch] shrink-0" aria-hidden="true" />
        )}
      </div>
      {expanded ? (
        <div id={optionsId} className="pb-2 pl-[4ch] pt-1">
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
        <ul aria-label="Cards in display order">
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
