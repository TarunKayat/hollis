/** Everything you are likely to change that is not dialogue. */
export const site = {
  name: 'Tallowmere',
  /** Replace public/logo.svg with your own mark, keeping the file name. */
  logo: `${import.meta.env.BASE_URL}logo.svg`,
  contact: {
    /** If set, a finished brief can be opened as an email to this address. */
    email: '',
    /** If set, a finished brief can be POSTed here as JSON: { name, need, budget }. */
    endpoint: '',
  },
};
