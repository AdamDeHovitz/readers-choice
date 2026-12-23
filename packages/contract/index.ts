// Each domain module exports only contracts (types aside): the registry
// and the snapshot treat every runtime export as an operation.
import * as books from "./books";
import * as clubs from "./clubs";
import * as connectedApps from "./connected-apps";
import * as invites from "./invites";
import * as meetings from "./meetings";
import * as rankings from "./rankings";
import * as themes from "./themes";
import * as yearReview from "./year-review";

/** Every operation contract, by domain. server/operations/ implements each. */
export const contracts = {
  books,
  clubs,
  connectedApps,
  invites,
  meetings,
  rankings,
  themes,
  yearReview,
};
