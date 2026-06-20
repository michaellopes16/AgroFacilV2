# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `example`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `React README`, you can find it at [`dataconnect-generated/react/README.md`](./react/README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*ListMyGuides*](#listmyguides)
  - [*SearchGuidesByTag*](#searchguidesbytag)
- [**Mutations**](#mutations)
  - [*CreateGuide*](#createguide)
  - [*AddStepToGuide*](#addsteptoguide)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `example`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@dataconnect/generated` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## ListMyGuides
You can execute the `ListMyGuides` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMyGuides(options?: ExecuteQueryOptions): QueryPromise<ListMyGuidesData, undefined>;

interface ListMyGuidesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyGuidesData, undefined>;
}
export const listMyGuidesRef: ListMyGuidesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMyGuides(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyGuidesData, undefined>;

interface ListMyGuidesRef {
  ...
  (dc: DataConnect): QueryRef<ListMyGuidesData, undefined>;
}
export const listMyGuidesRef: ListMyGuidesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMyGuidesRef:
```typescript
const name = listMyGuidesRef.operationName;
console.log(name);
```

### Variables
The `ListMyGuides` query has no variables.
### Return Type
Recall that executing the `ListMyGuides` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMyGuidesData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMyGuidesData {
  guides: ({
    title: string;
    description: string;
    createdAt?: TimestampString | null;
  })[];
}
```
### Using `ListMyGuides`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMyGuides } from '@dataconnect/generated';


// Call the `listMyGuides()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMyGuides();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMyGuides(dataConnect);

console.log(data.guides);

// Or, you can use the `Promise` API.
listMyGuides().then((response) => {
  const data = response.data;
  console.log(data.guides);
});
```

### Using `ListMyGuides`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMyGuidesRef } from '@dataconnect/generated';


// Call the `listMyGuidesRef()` function to get a reference to the query.
const ref = listMyGuidesRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMyGuidesRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.guides);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.guides);
});
```

## SearchGuidesByTag
You can execute the `SearchGuidesByTag` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
searchGuidesByTag(vars: SearchGuidesByTagVariables, options?: ExecuteQueryOptions): QueryPromise<SearchGuidesByTagData, SearchGuidesByTagVariables>;

interface SearchGuidesByTagRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: SearchGuidesByTagVariables): QueryRef<SearchGuidesByTagData, SearchGuidesByTagVariables>;
}
export const searchGuidesByTagRef: SearchGuidesByTagRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
searchGuidesByTag(dc: DataConnect, vars: SearchGuidesByTagVariables, options?: ExecuteQueryOptions): QueryPromise<SearchGuidesByTagData, SearchGuidesByTagVariables>;

interface SearchGuidesByTagRef {
  ...
  (dc: DataConnect, vars: SearchGuidesByTagVariables): QueryRef<SearchGuidesByTagData, SearchGuidesByTagVariables>;
}
export const searchGuidesByTagRef: SearchGuidesByTagRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the searchGuidesByTagRef:
```typescript
const name = searchGuidesByTagRef.operationName;
console.log(name);
```

### Variables
The `SearchGuidesByTag` query requires an argument of type `SearchGuidesByTagVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface SearchGuidesByTagVariables {
  tag: string;
}
```
### Return Type
Recall that executing the `SearchGuidesByTag` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `SearchGuidesByTagData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface SearchGuidesByTagData {
  guides: ({
    title: string;
    author: {
      username: string;
    };
  })[];
}
```
### Using `SearchGuidesByTag`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, searchGuidesByTag, SearchGuidesByTagVariables } from '@dataconnect/generated';

// The `SearchGuidesByTag` query requires an argument of type `SearchGuidesByTagVariables`:
const searchGuidesByTagVars: SearchGuidesByTagVariables = {
  tag: ..., 
};

// Call the `searchGuidesByTag()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await searchGuidesByTag(searchGuidesByTagVars);
// Variables can be defined inline as well.
const { data } = await searchGuidesByTag({ tag: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await searchGuidesByTag(dataConnect, searchGuidesByTagVars);

console.log(data.guides);

// Or, you can use the `Promise` API.
searchGuidesByTag(searchGuidesByTagVars).then((response) => {
  const data = response.data;
  console.log(data.guides);
});
```

### Using `SearchGuidesByTag`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, searchGuidesByTagRef, SearchGuidesByTagVariables } from '@dataconnect/generated';

// The `SearchGuidesByTag` query requires an argument of type `SearchGuidesByTagVariables`:
const searchGuidesByTagVars: SearchGuidesByTagVariables = {
  tag: ..., 
};

// Call the `searchGuidesByTagRef()` function to get a reference to the query.
const ref = searchGuidesByTagRef(searchGuidesByTagVars);
// Variables can be defined inline as well.
const ref = searchGuidesByTagRef({ tag: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = searchGuidesByTagRef(dataConnect, searchGuidesByTagVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.guides);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.guides);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## CreateGuide
You can execute the `CreateGuide` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createGuide(vars: CreateGuideVariables): MutationPromise<CreateGuideData, CreateGuideVariables>;

interface CreateGuideRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateGuideVariables): MutationRef<CreateGuideData, CreateGuideVariables>;
}
export const createGuideRef: CreateGuideRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createGuide(dc: DataConnect, vars: CreateGuideVariables): MutationPromise<CreateGuideData, CreateGuideVariables>;

interface CreateGuideRef {
  ...
  (dc: DataConnect, vars: CreateGuideVariables): MutationRef<CreateGuideData, CreateGuideVariables>;
}
export const createGuideRef: CreateGuideRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createGuideRef:
```typescript
const name = createGuideRef.operationName;
console.log(name);
```

### Variables
The `CreateGuide` mutation requires an argument of type `CreateGuideVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateGuideVariables {
  title: string;
  description: string;
}
```
### Return Type
Recall that executing the `CreateGuide` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateGuideData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateGuideData {
  guide_insert: Guide_Key;
}
```
### Using `CreateGuide`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createGuide, CreateGuideVariables } from '@dataconnect/generated';

// The `CreateGuide` mutation requires an argument of type `CreateGuideVariables`:
const createGuideVars: CreateGuideVariables = {
  title: ..., 
  description: ..., 
};

// Call the `createGuide()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createGuide(createGuideVars);
// Variables can be defined inline as well.
const { data } = await createGuide({ title: ..., description: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createGuide(dataConnect, createGuideVars);

console.log(data.guide_insert);

// Or, you can use the `Promise` API.
createGuide(createGuideVars).then((response) => {
  const data = response.data;
  console.log(data.guide_insert);
});
```

### Using `CreateGuide`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createGuideRef, CreateGuideVariables } from '@dataconnect/generated';

// The `CreateGuide` mutation requires an argument of type `CreateGuideVariables`:
const createGuideVars: CreateGuideVariables = {
  title: ..., 
  description: ..., 
};

// Call the `createGuideRef()` function to get a reference to the mutation.
const ref = createGuideRef(createGuideVars);
// Variables can be defined inline as well.
const ref = createGuideRef({ title: ..., description: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createGuideRef(dataConnect, createGuideVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.guide_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.guide_insert);
});
```

## AddStepToGuide
You can execute the `AddStepToGuide` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
addStepToGuide(vars: AddStepToGuideVariables): MutationPromise<AddStepToGuideData, AddStepToGuideVariables>;

interface AddStepToGuideRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AddStepToGuideVariables): MutationRef<AddStepToGuideData, AddStepToGuideVariables>;
}
export const addStepToGuideRef: AddStepToGuideRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
addStepToGuide(dc: DataConnect, vars: AddStepToGuideVariables): MutationPromise<AddStepToGuideData, AddStepToGuideVariables>;

interface AddStepToGuideRef {
  ...
  (dc: DataConnect, vars: AddStepToGuideVariables): MutationRef<AddStepToGuideData, AddStepToGuideVariables>;
}
export const addStepToGuideRef: AddStepToGuideRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the addStepToGuideRef:
```typescript
const name = addStepToGuideRef.operationName;
console.log(name);
```

### Variables
The `AddStepToGuide` mutation requires an argument of type `AddStepToGuideVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AddStepToGuideVariables {
  guideId: UUIDString;
  orderIndex: number;
  content: string;
}
```
### Return Type
Recall that executing the `AddStepToGuide` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AddStepToGuideData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AddStepToGuideData {
  step_insert: Step_Key;
}
```
### Using `AddStepToGuide`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, addStepToGuide, AddStepToGuideVariables } from '@dataconnect/generated';

// The `AddStepToGuide` mutation requires an argument of type `AddStepToGuideVariables`:
const addStepToGuideVars: AddStepToGuideVariables = {
  guideId: ..., 
  orderIndex: ..., 
  content: ..., 
};

// Call the `addStepToGuide()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await addStepToGuide(addStepToGuideVars);
// Variables can be defined inline as well.
const { data } = await addStepToGuide({ guideId: ..., orderIndex: ..., content: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await addStepToGuide(dataConnect, addStepToGuideVars);

console.log(data.step_insert);

// Or, you can use the `Promise` API.
addStepToGuide(addStepToGuideVars).then((response) => {
  const data = response.data;
  console.log(data.step_insert);
});
```

### Using `AddStepToGuide`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, addStepToGuideRef, AddStepToGuideVariables } from '@dataconnect/generated';

// The `AddStepToGuide` mutation requires an argument of type `AddStepToGuideVariables`:
const addStepToGuideVars: AddStepToGuideVariables = {
  guideId: ..., 
  orderIndex: ..., 
  content: ..., 
};

// Call the `addStepToGuideRef()` function to get a reference to the mutation.
const ref = addStepToGuideRef(addStepToGuideVars);
// Variables can be defined inline as well.
const ref = addStepToGuideRef({ guideId: ..., orderIndex: ..., content: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = addStepToGuideRef(dataConnect, addStepToGuideVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.step_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.step_insert);
});
```

