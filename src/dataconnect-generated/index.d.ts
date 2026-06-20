import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise, DataConnectSettings } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;
export const dataConnectSettings: DataConnectSettings;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface AddStepToGuideData {
  step_insert: Step_Key;
}

export interface AddStepToGuideVariables {
  guideId: UUIDString;
  orderIndex: number;
  content: string;
}

export interface Bookmark_Key {
  userId: UUIDString;
  guideId: UUIDString;
  __typename?: 'Bookmark_Key';
}

export interface CreateGuideData {
  guide_insert: Guide_Key;
}

export interface CreateGuideVariables {
  title: string;
  description: string;
}

export interface Guide_Key {
  id: UUIDString;
  __typename?: 'Guide_Key';
}

export interface ListMyGuidesData {
  guides: ({
    title: string;
    description: string;
    createdAt?: TimestampString | null;
  })[];
}

export interface SearchGuidesByTagData {
  guides: ({
    title: string;
    author: {
      username: string;
    };
  })[];
}

export interface SearchGuidesByTagVariables {
  tag: string;
}

export interface Step_Key {
  id: UUIDString;
  __typename?: 'Step_Key';
}

export interface Tag_Key {
  id: UUIDString;
  __typename?: 'Tag_Key';
}

export interface User_Key {
  id: UUIDString;
  __typename?: 'User_Key';
}

interface CreateGuideRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateGuideVariables): MutationRef<CreateGuideData, CreateGuideVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateGuideVariables): MutationRef<CreateGuideData, CreateGuideVariables>;
  operationName: string;
}
export const createGuideRef: CreateGuideRef;

export function createGuide(vars: CreateGuideVariables): MutationPromise<CreateGuideData, CreateGuideVariables>;
export function createGuide(dc: DataConnect, vars: CreateGuideVariables): MutationPromise<CreateGuideData, CreateGuideVariables>;

interface AddStepToGuideRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AddStepToGuideVariables): MutationRef<AddStepToGuideData, AddStepToGuideVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AddStepToGuideVariables): MutationRef<AddStepToGuideData, AddStepToGuideVariables>;
  operationName: string;
}
export const addStepToGuideRef: AddStepToGuideRef;

export function addStepToGuide(vars: AddStepToGuideVariables): MutationPromise<AddStepToGuideData, AddStepToGuideVariables>;
export function addStepToGuide(dc: DataConnect, vars: AddStepToGuideVariables): MutationPromise<AddStepToGuideData, AddStepToGuideVariables>;

interface ListMyGuidesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyGuidesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyGuidesData, undefined>;
  operationName: string;
}
export const listMyGuidesRef: ListMyGuidesRef;

export function listMyGuides(options?: ExecuteQueryOptions): QueryPromise<ListMyGuidesData, undefined>;
export function listMyGuides(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyGuidesData, undefined>;

interface SearchGuidesByTagRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: SearchGuidesByTagVariables): QueryRef<SearchGuidesByTagData, SearchGuidesByTagVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: SearchGuidesByTagVariables): QueryRef<SearchGuidesByTagData, SearchGuidesByTagVariables>;
  operationName: string;
}
export const searchGuidesByTagRef: SearchGuidesByTagRef;

export function searchGuidesByTag(vars: SearchGuidesByTagVariables, options?: ExecuteQueryOptions): QueryPromise<SearchGuidesByTagData, SearchGuidesByTagVariables>;
export function searchGuidesByTag(dc: DataConnect, vars: SearchGuidesByTagVariables, options?: ExecuteQueryOptions): QueryPromise<SearchGuidesByTagData, SearchGuidesByTagVariables>;

