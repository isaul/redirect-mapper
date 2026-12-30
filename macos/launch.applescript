on run
    set appPath to POSIX path of (path to me)
    if appPath does not end with "/" then set appPath to appPath & "/"
    try
        do shell script quoted form of (appPath & "Contents/Resources/launcher.sh")
    on error errorMessage
        display alert "Redirect Mapper could not start" message errorMessage as warning
    end try
end run
