import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { startTransition, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { Stage } from "../../api/types";
import { Button } from "../../shared/Button";
import { usd } from "../../shared/format";
import { Block, EmptyState, Loaded } from "../../shared/states";
import { DealForm } from "../deals/DealForm";
import { STAGES } from "../deals/stages";
import { openTotals, type Board } from "./board";
import { Column } from "./Column";
import { useBoard } from "./useBoard";

export function PipelinePage() {
  const { query, board, move } = useBoard();
  const [adding, setAdding] = useState<Stage>();
  const open = board && openTotals(board);
  const add = (
    <Button look="primary" onClick={() => setAdding("New")}>
      Add deal
    </Button>
  );

  function drop({ source, destination }: DropResult) {
    if (!destination || (source.droppableId === destination.droppableId && source.index === destination.index)) return;
    move(
      { stage: source.droppableId as Stage, index: source.index },
      { stage: destination.droppableId as Stage, index: destination.index },
    );
  }

  return (
    // As tall as the window, so each column scrolls by itself. The negative margin gives back some of the page's own space below.
    <div className="-mb-[18px] flex h-[calc(100vh-38px)] flex-col">
      <div className="mb-4 flex min-h-[42px] items-end gap-9">
        <h1 className="text-[34px] tracking-[-0.03em]">Pipeline</h1>
        {open && !!query.data?.length && (
          <>
            <Figure name="Open value" cents={open.value} />
            <Figure name="Expected revenue" cents={open.expected} />
            <div className="ml-auto">{add}</div>
          </>
        )}
      </div>
      <Loaded
        query={query}
        placeholder={
          <div className="grid grid-cols-6 gap-2">
            {STAGES.map(({ name }) => (
              <Block key={name} className="h-[70vh] rounded-[18px]!" />
            ))}
          </div>
        }
      >
        {(deals) => (
          <>
            {!deals.length && (
              <div className="mb-3.5 rounded-[18px] bg-white">
                <EmptyState
                  title="Your deals, stage by stage"
                  text="Add a deal here or in any column, then drag its card as the sale moves along."
                  action={add}
                />
              </div>
            )}
            <Columns board={board!} onDrop={drop} onAdd={setAdding} />
          </>
        )}
      </Loaded>
      {adding && <DealForm stage={adding} onClose={() => setAdding(undefined)} />}
    </div>
  );
}

/** Draws the cards that fit in the window at once, and the rest a moment later. */
function Columns({
  board,
  onDrop,
  onAdd,
}: {
  board: Board;
  onDrop: (result: DropResult) => void;
  onAdd: (stage: Stage) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  useEffect(() => startTransition(() => setShowAll(true)), []);
  return (
    <DragDropContext
      // Cards can't be added during a drag, so any still missing are drawn just before it starts.
      onBeforeCapture={() => flushSync(() => setShowAll(true))}
      onDragEnd={onDrop}
      dragHandleUsageInstructions="Press Enter to open the deal. Press Space to pick up the card, use the arrow keys to move it, and press Space again to drop it or Escape to cancel."
    >
      <div className="grid min-h-0 flex-1 grid-cols-6 gap-2">
        {STAGES.map((stage) => (
          <Column
            key={stage.name}
            stage={stage}
            deals={board[stage.name]}
            showAll={showAll}
            onAdd={() => onAdd(stage.name)}
          />
        ))}
      </div>
    </DragDropContext>
  );
}

const Figure = ({ name, cents }: { name: string; cents: number }) => (
  <p className="text-sm text-soft">
    {name}{" "}
    <b className="num ml-1.5 text-[22px] font-semibold tracking-[-0.05em] text-ink" data-testid={name}>
      {usd(cents)}
    </b>
  </p>
);
