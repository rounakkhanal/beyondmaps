export const initialView = { siteId: null, placeId: null, mode: 'auto', tour: false };
export function navigation(view, action) {
  switch (action.type) {
    case 'site':
      return { ...view, siteId: action.id, placeId: null, tour: action.tour === true };
    case 'place':
      return { ...view, placeId: action.id, tour: false };
    case 'mode':
      return { ...view, mode: action.value, tour: false };
    case 'stop':
      return { ...view, tour: false };
    case 'back':
      return view.placeId
        ? { ...view, placeId: null, tour: false }
        : { ...view, siteId: null, tour: false };
    case 'home':
      return { ...initialView };
    default:
      return view;
  }
}
