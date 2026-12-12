console.log("Start");
setTimeout(() => {
  console.log("Timeout 1");
},2000);
Promise.resolve().then(() => {
  console.log("Promise 1");
});
console.log("End");