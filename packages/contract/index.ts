// Each domain module exports only contracts (types aside): the registry
// and the snapshot treat every runtime export as an operation.
import * as account from "./account";
import * as books from "./books";
import * as calendar from "./calendar";
import * as clubs from "./clubs";
import * as connectedApps from "./connected-apps";
import * as invites from "./invites";
import * as libraries from "./libraries";
import * as meetings from "./meetings";
import * as moderation from "./moderation";
import * as notifications from "./notifications";
import * as rankings from "./rankings";
import * as themes from "./themes";
import * as yearReview from "./year-review";

/** Every operation contract, by domain. server/operations/ implements each. */
export const contracts = {
  account,
  books,
  calendar,
  clubs,
  connectedApps,
  invites,
  libraries,
  meetings,
  moderation,
  notifications,
  rankings,
  themes,
  yearReview,
};
