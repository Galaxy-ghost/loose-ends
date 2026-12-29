declare module 'virtual:example' {
  const example: {
    phone: import('../core/phone.ts').Phone;
    older: import('../core/summary.ts').Summary;
  };
  export default example;
}
