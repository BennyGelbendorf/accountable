import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { request } from "../../api/client";
import { useDeals } from "../../api/queries";
import type { Stage } from "../../api/types";
import { useMessage } from "../../shared/messages";
import { moveCard, toBoard, type Board } from "./board";

type Place = { stage: Stage; index: number };

/**
 * The board, with cards that move as soon as they are dropped.
 *
 * Moves are saved one after another. Until the last is saved, the board shows its own
 * copy; then it loads the saved one, which also puts a card back if saving it failed.
 */
export function useBoard() {
  const query = useDeals();
  const client = useQueryClient();
  const showMessage = useMessage();
  const saved = useMemo(() => query.data && toBoard(query.data), [query.data]);
  const [own, setOwn] = useState<Board>();
  const board = own ?? saved;
  const waiting = useRef(0);
  const queue = useRef(Promise.resolve());

  function move(from: Place, to: Place) {
    if (!board) return;
    const next = moveCard(board, from, to);
    setOwn(next.board);
    waiting.current++;
    queue.current = queue.current.then(() => save(next.dealId, to.stage, next.beforeId));
  }

  async function save(dealId: number, stage: Stage, beforeId: number | null) {
    try {
      // An answer to an earlier request must not replace what is being saved now.
      await client.cancelQueries({ queryKey: ["deals"], exact: true });
      await request("POST", `/deals/${dealId}/move`, { stage, before_deal_id: beforeId });
    } catch (error) {
      showMessage(`The deal wasn't moved. ${error instanceof Error ? error.message : ""}`, true);
    }
    waiting.current--;
    if (waiting.current) return;
    await client.invalidateQueries();
    if (!waiting.current) setOwn(undefined); // unless another card was dropped meanwhile
  }

  return { query, board, move };
}
