import { CreateGuideData, CreateGuideVariables, AddStepToGuideData, AddStepToGuideVariables, ListMyGuidesData, SearchGuidesByTagData, SearchGuidesByTagVariables } from '../';
import { UseDataConnectQueryResult, useDataConnectQueryOptions, UseDataConnectMutationResult, useDataConnectMutationOptions} from '@tanstack-query-firebase/react/data-connect';
import { UseQueryResult, UseMutationResult} from '@tanstack/react-query';
import { DataConnect } from 'firebase/data-connect';
import { FirebaseError } from 'firebase/app';


export function useCreateGuide(options?: useDataConnectMutationOptions<CreateGuideData, FirebaseError, CreateGuideVariables>): UseDataConnectMutationResult<CreateGuideData, CreateGuideVariables>;
export function useCreateGuide(dc: DataConnect, options?: useDataConnectMutationOptions<CreateGuideData, FirebaseError, CreateGuideVariables>): UseDataConnectMutationResult<CreateGuideData, CreateGuideVariables>;

export function useAddStepToGuide(options?: useDataConnectMutationOptions<AddStepToGuideData, FirebaseError, AddStepToGuideVariables>): UseDataConnectMutationResult<AddStepToGuideData, AddStepToGuideVariables>;
export function useAddStepToGuide(dc: DataConnect, options?: useDataConnectMutationOptions<AddStepToGuideData, FirebaseError, AddStepToGuideVariables>): UseDataConnectMutationResult<AddStepToGuideData, AddStepToGuideVariables>;

export function useListMyGuides(options?: useDataConnectQueryOptions<ListMyGuidesData>): UseDataConnectQueryResult<ListMyGuidesData, undefined>;
export function useListMyGuides(dc: DataConnect, options?: useDataConnectQueryOptions<ListMyGuidesData>): UseDataConnectQueryResult<ListMyGuidesData, undefined>;

export function useSearchGuidesByTag(vars: SearchGuidesByTagVariables, options?: useDataConnectQueryOptions<SearchGuidesByTagData>): UseDataConnectQueryResult<SearchGuidesByTagData, SearchGuidesByTagVariables>;
export function useSearchGuidesByTag(dc: DataConnect, vars: SearchGuidesByTagVariables, options?: useDataConnectQueryOptions<SearchGuidesByTagData>): UseDataConnectQueryResult<SearchGuidesByTagData, SearchGuidesByTagVariables>;
