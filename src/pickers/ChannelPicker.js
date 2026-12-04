import React from "react";
import { useTranslations, Autocomplete, useGraphqlQuery } from "@openimis/fe-core";

const PAGE_SIZE = 100;
/**
 * The active channels from the channels list, which always holds the defaults (Web, Mobile App, USSD).
 * The configured names are only a fallback for a database with no channels yet. One entry per name,
 * ignoring case, so "Mobile app" and "Mobile App" are not both offered.
 */
/** Channels only the mobile app and the USSD service file under: never offered on the web forms. */
const APP_CHANNELS = ["mobile app", "ussd"];

export const isAppChannel = (name) => APP_CHANNELS.includes(`${name ?? ""}`.trim().toLowerCase());

function channelOptionsFrom(channels, fallback) {
  const seen = new Set();
  return (channels.length ? channels : fallback).filter((name) => {
    const key = `${name ?? ""}`.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const CHANNELS_QUERY = `
  query GetGrievanceChannels($first: Int) {
    grievanceChannels(first: $first, isActive: true) {
      edges {
        node {
          id
          name
        }
      }
    }
  }
`;

const FALLBACK_QUERY = `
  query GetGrievanceChannelFallback {
    grievanceConfig {
      grievanceChannels
    }
  }
`;

function ChannelPicker(props) {
  const {
    onChange,
    readOnly,
    required,
    withLabel = true,
    withPlaceholder,
    value,
    label,
    filterOptions,
    filterSelectedOptions,
    placeholder,
    multiple,
    // on the filing and edit forms: leave out Mobile App and USSD (searching may still use them)
    formOnly = false,
  } = props;
  const { formatMessage } = useTranslations("ticket");

  const { isLoading, data, error } = useGraphqlQuery(
    CHANNELS_QUERY,
    { first: PAGE_SIZE },
    { skip: false },
  );
  const {
    isLoading: isFallbackLoading,
    data: fallbackData,
    error: fallbackError,
  } = useGraphqlQuery(
    FALLBACK_QUERY,
    {},
    { skip: false },
  );
  const channelOptions = data?.grievanceChannels?.edges?.map(({ node }) => node.name) ?? [];
  const fallbackOptions = fallbackData?.grievanceConfig?.grievanceChannels ?? [];
  const allOptions = channelOptionsFrom(channelOptions, fallbackOptions);
  const options = formOnly ? allOptions.filter((name) => !isAppChannel(name)) : allOptions;

  return (
    <Autocomplete
      multiple={multiple}
      required={required}
      placeholder={placeholder ?? formatMessage("ChannelPicker.placeholder")}
      label={label ?? formatMessage("ChannelPicker.label")}
      error={error ?? fallbackError}
      withLabel={withLabel}
      withPlaceholder={withPlaceholder}
      readOnly={readOnly}
      options={options}
      isLoading={isLoading || isFallbackLoading}
      value={value}
      getOptionLabel={(option) => `${option}`}
      onChange={(option) => onChange(option, option ? `${option}` : null)}
      filterOptions={filterOptions}
      filterSelectedOptions={filterSelectedOptions}
      onInputChange={() => {}}
    />
  );
}

export default ChannelPicker;
